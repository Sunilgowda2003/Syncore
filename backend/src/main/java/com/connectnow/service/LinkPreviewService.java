
package com.connectnow.service;

import java.io.IOException;
import java.io.InputStream;
import java.net.InetAddress;
import java.net.URI;
import java.net.UnknownHostException;
import java.util.Locale;
import java.util.function.Function;

import org.apache.hc.client5.http.DnsResolver;
import org.apache.hc.client5.http.classic.methods.HttpGet;
import org.apache.hc.client5.http.config.ConnectionConfig;
import org.apache.hc.client5.http.config.RequestConfig;
import org.apache.hc.client5.http.impl.classic.CloseableHttpClient;
import org.apache.hc.client5.http.impl.classic.HttpClients;
import org.apache.hc.client5.http.impl.io.PoolingHttpClientConnectionManager;
import org.apache.hc.client5.http.impl.io.PoolingHttpClientConnectionManagerBuilder;
import org.apache.hc.core5.util.Timeout;
import org.jsoup.Jsoup;
import org.jsoup.nodes.Document;
import org.jsoup.nodes.Element;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import com.connectnow.dto.LinkPreviewResponse;

@Service
public class LinkPreviewService {

    private static final int MAX_REDIRECTS = 3;
    private static final int MAX_BODY_SIZE = 1024 * 1024;

    private final CloseableHttpClient httpClient;

    private record FetchedPage(
            int statusCode,
            String contentType,
            byte[] body
    ) {
    }

    @FunctionalInterface
    interface HostResolver {
        InetAddress[] resolve(String host) throws UnknownHostException;
    }

    public LinkPreviewService() {
        this(createHttpClient());
    }

    LinkPreviewService(CloseableHttpClient httpClient) {
        this.httpClient = httpClient;
    }

    private static CloseableHttpClient createHttpClient() {

        DnsResolver dnsResolver = createDnsResolver(
                InetAddress::getAllByName
        );

        ConnectionConfig connectionConfig = ConnectionConfig.custom()
                .setConnectTimeout(Timeout.ofSeconds(5))
                .build();

        PoolingHttpClientConnectionManager connectionManager =
                PoolingHttpClientConnectionManagerBuilder.create()
                        .setDefaultConnectionConfig(connectionConfig)
                        .setDnsResolver(dnsResolver)
                        .build();

        return HttpClients.custom()
                .setConnectionManager(connectionManager)
                .disableRedirectHandling()
                .build();
    }

    static DnsResolver createDnsResolver(HostResolver hostResolver) {

        return new DnsResolver() {

            @Override
            public InetAddress[] resolve(String host)
                    throws UnknownHostException {

                if (isIpLiteral(host)
                        || host.equalsIgnoreCase("localhost")
                        || host.toLowerCase(Locale.ROOT).endsWith(".localhost")
                        || host.toLowerCase(Locale.ROOT).endsWith(".local")
                        || host.toLowerCase(Locale.ROOT).endsWith(".internal")) {

                    throw new UnknownHostException(
                            "Internal hosts are not allowed."
                    );
                }

                InetAddress[] addresses = hostResolver.resolve(host);

                if (addresses == null || addresses.length == 0) {
                    throw new UnknownHostException(
                            "Unable to resolve hostname."
                    );
                }

                for (InetAddress address : addresses) {
                    if (!isPublicAddress(address)) {
                        throw new UnknownHostException(
                                "Private network addresses are not allowed."
                        );
                    }
                }

                return addresses;
            }

            @Override
            public String resolveCanonicalHostname(String host)
                    throws UnknownHostException {
                return host;
            }
        };
    }

    @Cacheable(
            cacheNames = "linkPreviews",
            key = "T(java.net.URI).create(#rawUrl.trim()).normalize().toString()"
    )
    public LinkPreviewResponse getPreview(String rawUrl) {

        try {

            URI uri = validateUrl(rawUrl);

            FetchedPage response = fetch(uri, 0);

            String contentType = response.contentType() != null
                    ? response.contentType()
                    : "";

            if (!contentType.toLowerCase(Locale.ROOT)
                    .contains("text/html")) {

                throw new IllegalArgumentException(
                        "The provided URL does not return an HTML page."
                );
            }

            byte[] body = response.body();

            if (body.length > MAX_BODY_SIZE) {
                throw new IllegalArgumentException(
                        "Website content is too large."
                );
            }

            Document document = Jsoup.parse(
                    new String(
                            body,
                            java.nio.charset.StandardCharsets.UTF_8
                    ),
                    uri.toString()
            );

            String host = uri.getHost();

            String title = getMetaContent(document, "og:title");

            if (title == null) {
                title = document.title();
            }

            String description =
                    getMetaContent(document, "og:description");

            if (description == null) {
                description = getMetaContent(document, "description");
            }

            String image = getMetaContent(document, "og:image");

            if (image != null) {

                URI imageUri =
                        validateUrl(uri.resolve(image).toString());

                image = imageUri.toString();
            }

            String siteName =
                    getMetaContent(document, "og:site_name");

            if (siteName == null) {
                siteName = host;
            }

            return new LinkPreviewResponse(
                    uri.toString(),
                    title,
                    description,
                    image,
                    siteName
            );

        } catch (IllegalArgumentException exception) {

            System.err.println(
                    "LINK PREVIEW ERROR: " + exception.getMessage()
            );

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    exception.getMessage()
            );

        } catch (IOException exception) {

            exception.printStackTrace();

            throw new ResponseStatusException(
                    HttpStatus.BAD_GATEWAY,
                    "Unable to fetch website content."
            );
        }
    }

    private FetchedPage fetch(URI uri, int redirectCount)
            throws IOException {

        // Validate the hostname without performing a separate DNS lookup.
        // The custom HttpClient DNS resolver validates addresses at connection time.
        validatePublicHost(uri);

        HttpGet request = new HttpGet(uri);

        RequestConfig requestConfig = RequestConfig.custom()
                .setResponseTimeout(Timeout.ofSeconds(8))
                .setConnectionRequestTimeout(Timeout.ofSeconds(5))
                .build();

        request.setConfig(requestConfig);

        request.setHeader(
                "User-Agent",
                "Syncore-LinkPreview/1.0"
        );

        request.setHeader("Accept", "text/html");

        try (var response = httpClient.execute(request)) {

            int status = response.getCode();

            if (status >= 300 && status < 400) {

                if (redirectCount >= MAX_REDIRECTS) {
                    throw new IllegalArgumentException(
                            "Too many redirects."
                    );
                }

                var locationHeader =
                        response.getFirstHeader("Location");

                if (locationHeader == null) {
                    throw new IllegalArgumentException(
                            "Redirect location is missing."
                    );
                }

                URI redirectUri =
                        uri.resolve(locationHeader.getValue());

             // Validate the new destination before following it.
                redirectUri = validateUrl(redirectUri.toString());

                // Prevent HTTPS-to-HTTP redirect downgrade.
                if ("https".equalsIgnoreCase(uri.getScheme())
                        && "http".equalsIgnoreCase(redirectUri.getScheme())) {
                    throw new IllegalArgumentException(
                            "HTTPS to HTTP redirects are not allowed."
                    );
                }

                return fetch(
                        redirectUri,
                        redirectCount + 1
                );
            }

            if (status < 200 || status >= 300) {
                throw new IllegalArgumentException(
                        "Website returned HTTP status: " + status
                );
            }

            var entity = response.getEntity();

            if (entity == null) {
                throw new IllegalArgumentException(
                        "Website returned an empty response."
                );
            }

            String contentType = entity.getContentType();

            try (InputStream inputStream = entity.getContent()) {

                byte[] body =
                        inputStream.readNBytes(MAX_BODY_SIZE + 1);

                if (body.length > MAX_BODY_SIZE) {
                    throw new IllegalArgumentException(
                            "Website content is too large."
                    );
                }

                return new FetchedPage(
                        status,
                        contentType,
                        body
                );
            }
        }
    }

    private URI validateUrl(String rawUrl) {

        if (rawUrl == null || rawUrl.isBlank()) {
            throw new IllegalArgumentException(
                    "URL is required."
            );
        }

        URI uri = URI.create(rawUrl.trim()).normalize();

        String scheme = uri.getScheme();

        if (scheme == null
                || !(scheme.equalsIgnoreCase("http")
                || scheme.equalsIgnoreCase("https"))) {

            throw new IllegalArgumentException(
                    "Only HTTP and HTTPS URLs are allowed."
            );
        }

        if (uri.getHost() == null
                || uri.getUserInfo() != null
                || uri.getFragment() != null) {

            throw new IllegalArgumentException(
                    "Invalid URL."
            );
        }

        if (uri.getPort() != -1
                && uri.getPort() != 80
                && uri.getPort() != 443) {

            throw new IllegalArgumentException(
                    "Custom ports are not allowed."
            );
        }

        return uri;
    }

    private void validatePublicHost(URI uri) {

        String host = uri.getHost().toLowerCase(Locale.ROOT);

        if (isIpLiteral(host)) {
            throw new IllegalArgumentException(
                    "Direct IP addresses are not allowed."
            );
        }

        if (host.equals("localhost")
                || host.endsWith(".localhost")
                || host.endsWith(".local")
                || host.endsWith(".internal")) {

            throw new IllegalArgumentException(
                    "Private network URLs are not allowed."
            );
        }
    }

    private static boolean isIpLiteral(String host) {

        if (host.contains(":")) {
            return true;
        }

        String[] parts = host.split("\\.", -1);

        if (parts.length != 4) {
            return false;
        }

        for (String part : parts) {

            if (part.isEmpty() || !part.matches("\\d{1,3}")) {
                return false;
            }

            int octet;

            try {
                octet = Integer.parseInt(part);
            } catch (NumberFormatException exception) {
                return false;
            }

            if (octet > 255) {
                return false;
            }
        }

        return true;
    }

    private static boolean isPublicAddress(InetAddress address) {

        byte[] bytes = address.getAddress();

        if (address.isAnyLocalAddress()
                || address.isLoopbackAddress()
                || address.isLinkLocalAddress()
                || address.isSiteLocalAddress()
                || address.isMulticastAddress()) {

            return false;
        }

        if (bytes.length == 4) {
            return isPublicIpv4(bytes);
        }

        if (bytes.length == 16) {
            return isPublicIpv6(bytes);
        }

        return false;
    }

    private static boolean isPublicIpv4(byte[] ip) {

        int a = ip[0] & 0xFF;
        int b = ip[1] & 0xFF;
        int c = ip[2] & 0xFF;

        // Unspecified and current network.
        if (a == 0) {
            return false;
        }

        // Private networks.
        if (a == 10
                || (a == 172 && b >= 16 && b <= 31)
                || (a == 192 && b == 168)) {
            return false;
        }

        // Shared address space: 100.64.0.0/10.
        if (a == 100 && b >= 64 && b <= 127) {
            return false;
        }

        // Loopback.
        if (a == 127) {
            return false;
        }

        // Link-local.
        if (a == 169 && b == 254) {
            return false;
        }

        // Protocol assignments and special-purpose range.
        if (a == 192 && b == 0 && c == 0) {
            return false;
        }

        // Documentation range.
        if (a == 192 && b == 0 && c == 2) {
            return false;
        }

        // Deprecated 6to4 relay anycast.
        if (a == 192 && b == 88 && c == 99) {
            return false;
        }

        // Documentation range.
        if (a == 198 && b == 51 && c == 100) {
            return false;
        }

        if (a == 203 && b == 0 && c == 113) {
            return false;
        }

        // Benchmark testing networks: 198.18.0.0/15.
        if (a == 198 && (b == 18 || b == 19)) {
            return false;
        }

        // Multicast and reserved ranges.
        if (a >= 224) {
            return false;
        }

        return true;
    }


    private static boolean isPublicIpv6(byte[] ip) {

        // Reject IPv4-mapped IPv6 addresses.
        boolean ipv4Mapped = true;

        for (int i = 0; i < 10; i++) {
            if (ip[i] != 0) {
                ipv4Mapped = false;
                break;
            }
        }

        if (ipv4Mapped && ip[10] == (byte) 0xFF
                && ip[11] == (byte) 0xFF) {
            return false;
        }

        // NAT64 well-known prefix: 64:ff9b::/96.
        if ((ip[0] & 0xFF) == 0x00
                && (ip[1] & 0xFF) == 0x64
                && (ip[2] & 0xFF) == 0xFF
                && (ip[3] & 0xFF) == 0x9B) {

            byte[] embeddedIpv4 = {
                    ip[12], ip[13], ip[14], ip[15]
            };

            return isPublicIpv4(embeddedIpv4);
        }

        // Allow only global unicast IPv6: 2000::/3.
        if ((ip[0] & 0xE0) != 0x20) {
            return false;
        }

        // Reject special-purpose ranges.

        // Teredo: 2001::/32.
        if ((ip[0] & 0xFF) == 0x20
                && (ip[1] & 0xFF) == 0x01
                && ip[2] == 0
                && ip[3] == 0) {
            return false;
        }

        // Benchmarking: 2001:2::/48.
        if ((ip[0] & 0xFF) == 0x20
                && (ip[1] & 0xFF) == 0x01
                && ip[2] == 0
                && ip[3] == 2
                && ip[4] == 0
                && ip[5] == 0) {
            return false;
        }

        // Documentation: 2001:db8::/32.
        if ((ip[0] & 0xFF) == 0x20
                && (ip[1] & 0xFF) == 0x01
                && (ip[2] & 0xFF) == 0x0D
                && (ip[3] & 0xFF) == 0xB8) {
            return false;
        }

        // ORCHID ranges.
        if ((ip[0] & 0xFF) == 0x20
                && (ip[1] & 0xFF) == 0x01
                && ip[2] == 0
                && ((ip[3] & 0xF0) == 0x10
                || (ip[3] & 0xF0) == 0x20)) {
            return false;
        }

        // 6to4: 2002::/16.
        if ((ip[0] & 0xFF) == 0x20
                && (ip[1] & 0xFF) == 0x02) {
            return false;
        }

        return true;
    }


    private String getMetaContent(
            Document document,
            String property
    ) {

        Element element = document.selectFirst(
                "meta[property=" + property
                        + "], meta[name=" + property + "]"
        );

        if (element == null) {
            return null;
        }

        String content = element.attr("content").trim();

        return content.isEmpty() ? null : content;
    }
}
