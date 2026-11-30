// Les petites icônes dessinées de l'application (à la place des emojis : jamais d'emoji dans l'interface).
// Trait fin, couleur du texte (currentColor), taille choisie avec className.

type IconProps = { className?: string };

function Svg({ className = "size-5", children }: IconProps & { children: React.ReactNode }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>
      {children}
    </svg>
  );
}

export const UiCalendar = (p: IconProps) => (
  <Svg {...p}>
    <rect x="3.5" y="5" width="17" height="15" rx="3" />
    <path d="M8 3v4M16 3v4M3.5 10h17M8 14h2M14 14h2M8 17h2" />
  </Svg>
);
export const UiCheckCircle = (p: IconProps) => (
  <Svg {...p}>
    <circle cx="12" cy="12" r="9" />
    <path d="m8 12.5 2.8 2.8L16.5 9.5" />
  </Svg>
);
export const UiShare = (p: IconProps) => (
  <Svg {...p}>
    <path d="M12 15V3M8 7l4-4 4 4" />
    <path d="M6 11H5a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-8a1 1 0 0 0-1-1h-1" />
  </Svg>
);
export const UiWarning = (p: IconProps) => (
  <Svg {...p}>
    <path d="M10.3 3.9 2.4 17.6A2 2 0 0 0 4.1 20.6h15.8a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z" />
    <path d="M12 9v4M12 17h.01" />
  </Svg>
);
export const UiUpload = (p: IconProps) => (
  <Svg {...p}>
    <path d="M12 16V4M7 9l5-5 5 5" />
    <path d="M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3" />
  </Svg>
);
export const UiPhoneOff = (p: IconProps) => (
  <Svg {...p}>
    <path d="M10.7 13.3a16 16 0 0 0 3.4 2.6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.9.6 2.9.7a2 2 0 0 1 1.6 2v3a2 2 0 0 1-2.2 2A19.8 19.8 0 0 1 3.1 4.2 2 2 0 0 1 5.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 2 .7 2.9a2 2 0 0 1-.4 2.1L9.1 10" />
    <path d="M22 2 2 22" />
  </Svg>
);
export const UiHourglass = (p: IconProps) => (
  <Svg {...p}>
    <path d="M6 2h12M6 22h12" />
    <path d="M7 2v4a5 5 0 0 0 2.5 4.3L12 12l2.5-1.7A5 5 0 0 0 17 6V2M7 22v-4a5 5 0 0 1 2.5-4.3L12 12l2.5 1.7A5 5 0 0 1 17 18v4" />
  </Svg>
);
export const UiLock = (p: IconProps) => (
  <Svg {...p}>
    <rect x="4.5" y="10.5" width="15" height="10.5" rx="2.5" />
    <path d="M8 10.5V7.5a4 4 0 0 1 8 0v3M12 15v2" />
  </Svg>
);
export const UiAlarm = (p: IconProps) => (
  <Svg {...p}>
    <circle cx="12" cy="13" r="8" />
    <path d="M12 9v4l2.5 1.5M5 3 2 6M19 3l3 3" />
  </Svg>
);
export const UiDoor = (p: IconProps) => (
  <Svg {...p}>
    <path d="M4 21h16M6 21V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v17" />
    <path d="M14.5 12h.01" />
  </Svg>
);
export const UiFolder = (p: IconProps) => (
  <Svg {...p}>
    <path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z" />
  </Svg>
);
export const UiPaperclip = (p: IconProps) => (
  <Svg {...p}>
    <path d="m21 11-8.5 8.5a5.5 5.5 0 0 1-7.8-7.8l8.5-8.5a3.7 3.7 0 0 1 5.2 5.2l-8.5 8.5a1.8 1.8 0 0 1-2.6-2.6L15 6.5" />
  </Svg>
);
export const UiHeadphones = (p: IconProps) => (
  <Svg {...p}>
    <path d="M3 18v-6a9 9 0 0 1 18 0v6" />
    <path d="M21 19a2 2 0 0 1-2 2h-1v-6h3ZM3 19a2 2 0 0 0 2 2h1v-6H3Z" />
  </Svg>
);
export const UiSpeaker = (p: IconProps) => (
  <Svg {...p}>
    <path d="M11 5 6 9H2v6h4l5 4Z" />
    <path d="M15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14" />
  </Svg>
);
export const UiDice = (p: IconProps) => (
  <Svg {...p}>
    <rect x="3.5" y="3.5" width="17" height="17" rx="4" />
    <path d="M8.5 8.5h.01M15.5 8.5h.01M12 12h.01M8.5 15.5h.01M15.5 15.5h.01" strokeWidth={2.8} />
  </Svg>
);

/** L'icône d'un fichier selon sa sorte (pdf, image, vidéo, son, bureautique, autre). */
export function UiFileKind({ kind, name = "", className }: { kind: string; name?: string; className?: string }) {
  const ext = name.split(".").pop()?.toLowerCase() ?? "";
  if (kind === "image")
    return (
      <Svg className={className}>
        <rect x="3" y="4" width="18" height="16" rx="3" />
        <circle cx="9" cy="10" r="1.6" />
        <path d="m21 16-5-5-9 9" />
      </Svg>
    );
  if (kind === "video")
    return (
      <Svg className={className}>
        <rect x="2.5" y="6" width="13" height="12" rx="2.5" />
        <path d="m15.5 10.5 6-3.5v10l-6-3.5" />
      </Svg>
    );
  if (kind === "audio") return <UiHeadphones className={className} />;
  const lines =
    kind === "office" && ["xls", "xlsx", "ods", "csv"].includes(ext)
      ? "M8 13h8M8 17h8M12 11v8"
      : kind === "office" && ["ppt", "pptx", "pps", "ppsx", "odp", "key"].includes(ext)
        ? "M8 17v-3M12 17v-5M16 17v-2"
        : "M8 13h8M8 17h5";
  if (kind === "pdf" || kind === "office")
    return (
      <Svg className={className}>
        <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8Z" />
        <path d="M14 3v5h5" />
        <path d={lines} />
      </Svg>
    );
  return <UiPaperclip className={className} />;
}
