package com.connectnow.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.when;

import org.apache.hc.client5.http.classic.methods.HttpGet;
import org.apache.hc.client5.http.impl.classic.CloseableHttpClient;

import org.apache.hc.core5.http.HttpEntity;

import java.net.InetAddress;
import java.net.UnknownHostException;

import org.apache.hc.client5.http.DnsResolver;

import org.junit.jupiter.api.Test;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.http.HttpStatus;
import org.apache.hc.client5.http.impl.classic.CloseableHttpResponse;

class LinkPreviewSecurityTest {

    @Test
    void shouldRejectRedirectToLocalhost() throws Exception {

        CloseableHttpClient mockClient =
                mock(CloseableHttpClient.class);

        CloseableHttpResponse redirectResponse =
                mock(CloseableHttpResponse.class);

        when(redirectResponse.getCode()).thenReturn(302);

        when(redirectResponse.getFirstHeader("Location"))
                .thenReturn(
                        new org.apache.hc.core5.http.message.BasicHeader(
                                "Location",
                                "http://127.0.0.1"
                        )
                );

        when(mockClient.execute(
                org.mockito.ArgumentMatchers.any(HttpGet.class)
        )).thenReturn(redirectResponse);

        LinkPreviewService service =
                new LinkPreviewService(mockClient);

        ResponseStatusException exception =
                assertThrows(
                        ResponseStatusException.class,
                        () -> service.getPreview(
                                "https://example.com"
                        )
                );

        assertEquals(
                HttpStatus.BAD_REQUEST,
                exception.getStatusCode()
        );

        verify(mockClient, times(1))
                .execute(org.mockito.ArgumentMatchers.any(HttpGet.class));
    }

    @Test
    void shouldAllowPublicDnsAddress() throws Exception {

        InetAddress publicIp =
                InetAddress.getByAddress(new byte[]{
                        8, 8, 8, 8
                });

        DnsResolver resolver = LinkPreviewService.createDnsResolver(
                host -> new InetAddress[]{publicIp}
        );

        InetAddress[] result = resolver.resolve("example.com");

        assertEquals(1, result.length);
        assertEquals(publicIp, result[0]);
    }

    @Test
    void shouldRejectPrivateDnsAddress() throws Exception {

        InetAddress privateIp =
                InetAddress.getByAddress(new byte[]{
                        10, 0, 0, 1
                });

        DnsResolver resolver = LinkPreviewService.createDnsResolver(
                host -> new InetAddress[]{privateIp}
        );

        assertThrows(
                UnknownHostException.class,
                () -> resolver.resolve("example.com")
        );
    }

    @Test
    void shouldRejectMixedPublicAndPrivateDnsAddresses()
            throws Exception {

        InetAddress publicIp =
                InetAddress.getByAddress(new byte[]{
                        8, 8, 8, 8
                });

        InetAddress privateIp =
                InetAddress.getByAddress(new byte[]{
                        (byte) 192, (byte) 168, 1, 1
                });

        DnsResolver resolver = LinkPreviewService.createDnsResolver(
                host -> new InetAddress[]{
                        publicIp,
                        privateIp
                }
        );

        assertThrows(
                UnknownHostException.class,
                () -> resolver.resolve("example.com")
        );
    }

    @Test
    void shouldRejectPrivateAddressOnSubsequentDnsResolution()
            throws Exception {

        InetAddress publicIp =
                InetAddress.getByAddress(new byte[]{
                        8, 8, 8, 8
                });

        InetAddress privateIp =
                InetAddress.getByAddress(new byte[]{
                        127, 0, 0, 1
                });

        java.util.concurrent.atomic.AtomicInteger calls =
                new java.util.concurrent.atomic.AtomicInteger();

        DnsResolver resolver = LinkPreviewService.createDnsResolver(
                host -> calls.getAndIncrement() == 0
                        ? new InetAddress[]{publicIp}
                        : new InetAddress[]{privateIp}
        );

        assertEquals(1, resolver.resolve("example.com").length);

        assertThrows(
                UnknownHostException.class,
                () -> resolver.resolve("example.com")
        );

        assertEquals(2, calls.get());
    }

    @Test
    void shouldRejectIpv6LoopbackAddress() throws Exception {

        InetAddress loopback =
                InetAddress.getByAddress(
                        new byte[]{
                                0, 0, 0, 0, 0, 0, 0, 0,
                                0, 0, 0, 0, 0, 0, 0, 1
                        }
                );

        DnsResolver resolver =
                LinkPreviewService.createDnsResolver(
                        host -> new InetAddress[]{loopback}
                );

        assertThrows(
                UnknownHostException.class,
                () -> resolver.resolve("example.com")
        );
    }

    @Test
    void shouldRejectIpv6UniqueLocalAddress() throws Exception {

        InetAddress privateIp =
                InetAddress.getByAddress(
                        new byte[]{
                                (byte) 0xfc, 0, 0, 0,
                                0, 0, 0, 0,
                                0, 0, 0, 0,
                                0, 0, 0, 1
                        }
                );

        DnsResolver resolver =
                LinkPreviewService.createDnsResolver(
                        host -> new InetAddress[]{privateIp}
                );

        assertThrows(
                UnknownHostException.class,
                () -> resolver.resolve("example.com")
        );
    }
}