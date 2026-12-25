export default function SandboxFrame({ html = "", title = "Website preview", className = "", ...frameProps }) {
  return (
    <iframe
      title={title}
      srcDoc={typeof html === "string" ? html : ""}
      sandbox="allow-scripts"
      referrerPolicy="no-referrer"
      className={className}
      {...frameProps}
    />
  );
}
