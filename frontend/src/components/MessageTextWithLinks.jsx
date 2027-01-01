
const MessageTextWithLinks = ({ text = "" }) => {
  const urlPattern = /(https?:\/\/[^\s]+)/gi;

  const parts = text.split(urlPattern);

  return (
    <span>
      {parts.map((part, index) => {
        if (/^https?:\/\//i.test(part)) {
          const cleanUrl = part.replace(/[.,!?;:)]+$/, "");
          const trailingText = part.slice(cleanUrl.length);

          return (
            <span key={index}>
              <a
                href={cleanUrl}
                target="_blank"
                rel="noopener noreferrer"
                style={{
                color: "#462cda",
                textDecoration: "underline",
                textUnderlineOffset: "3px",
                fontWeight: 600,
                overflowWrap: "anywhere",
                }}
              >
                {cleanUrl}
              </a>
              {trailingText}
            </span>
          );
        }

        return <span key={index}>{part}</span>;
      })}
    </span>
  );
};

export default MessageTextWithLinks;
