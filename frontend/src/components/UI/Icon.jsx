// Ícones SVG inline do MeuCaminho (lei 24 — formas simples, sem emoji
// funcional). Traço consistente, cor via currentColor, decorativos por
// padrão (aria-hidden): quem nomeia a ação é o controle que contém o ícone.
const paths = {
  home: (
    <>
      <path d="M4 11.5 12 4l8 7.5" />
      <path d="M6 10v9h12v-9" />
      <path d="M10 19v-5h4v5" />
    </>
  ),
  flame: (
    <path d="M12 3c.6 3.2-1.2 4.8-2.6 6.2C8 10.6 7 12 7 14a5 5 0 0 0 10 0c0-1.6-.7-2.9-1.6-4.2-.5 1-1.2 1.7-2.2 2.1.4-2.9-.2-6.2-1.2-8.9Z" />
  ),
  layers: (
    <>
      <path d="m12 4 9 4.5-9 4.5L3 8.5 12 4Z" />
      <path d="m4.5 12.5 7.5 3.7 7.5-3.7" />
      <path d="m4.5 16.5 7.5 3.7 7.5-3.7" />
    </>
  ),
  book: (
    <>
      <path d="M12 6c-1.8-1.6-4.2-2.2-7-2v14c2.8-.2 5.2.4 7 2 1.8-1.6 4.2-2.2 7-2V4c-2.8-.2-5.2.4-7 2Z" />
      <path d="M12 6v14" />
    </>
  ),
  sparkles: (
    <>
      <path d="M12 4l1.7 4.6L18 10l-4.3 1.4L12 16l-1.7-4.6L6 10l4.3-1.4L12 4Z" />
      <path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8L19 15Z" />
      <path d="M5 15l.7 1.8L7.5 17.5l-1.8.7L5 20l-.7-1.8L2.5 17.5l1.8-.7L5 15Z" />
    </>
  ),
  user: (
    <>
      <circle cx="12" cy="8" r="3.6" />
      <path d="M5 20c1.2-3.4 3.8-5 7-5s5.8 1.6 7 5" />
    </>
  ),
  calendar: (
    <>
      <rect x="4" y="5.5" width="16" height="15" rx="2.5" />
      <path d="M4 10h16M8.5 3.5v4M15.5 3.5v4" />
    </>
  ),
  refresh: (
    <>
      <path d="M20 12a8 8 0 1 1-2.3-5.6" />
      <path d="M20 3.5V8h-4.5" />
    </>
  ),
  trophy: (
    <>
      <path d="M7 4h10v5a5 5 0 0 1-10 0V4Z" />
      <path d="M7 5.5H4.5a2.8 2.8 0 0 0 3 4.4M17 5.5h2.5a2.8 2.8 0 0 1-3 4.4" />
      <path d="M12 14v3M8.5 20h7M10 17h4l.6 3H9.4L10 17Z" />
    </>
  ),
  users: (
    <>
      <circle cx="9" cy="8.5" r="3.2" />
      <path d="M3.5 19.5c.9-3 2.9-4.5 5.5-4.5s4.6 1.5 5.5 4.5" />
      <path d="M15.5 5.8a3.2 3.2 0 0 1 0 5.9M17.8 15.4c1.5.7 2.5 2 3 4.1" />
    </>
  ),
  share: (
    <>
      <path d="M12 15V4" />
      <path d="m7.5 8 4.5-4.5L16.5 8" />
      <path d="M5 13v6.5A1.5 1.5 0 0 0 6.5 21h11A1.5 1.5 0 0 0 19 19.5V13" />
    </>
  ),
  sprout: (
    <>
      <path d="M12 21v-8" />
      <path d="M12 13c0-3.6-2.6-6-7-6 0 4.4 2.4 6.6 7 6Z" />
      <path d="M12 11c0-3.2 2.3-5.4 6.5-5.4 0 4-2.2 6-6.5 5.4Z" />
    </>
  ),
  check: <path d="m4.5 12.5 5 5L19.5 7" />,
  play: <path d="M8 5.5v13l11-6.5-11-6.5Z" />,
  chevronRight: <path d="m9 5 7 7-7 7" />,
  scroll: (
    <>
      <path d="M7 4h11a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H7" />
      <path d="M7 4a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2" />
      <path d="M10 9h6M10 13h6" />
    </>
  ),
  landmark: (
    <>
      <path d="m3.5 9.5 8.5-5 8.5 5" />
      <path d="M5 20h14M6.5 20v-7M10.2 20v-7M13.8 20v-7M17.5 20v-7" />
    </>
  ),
  globe: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M3.5 12h17M12 3.5c2.4 2.3 3.6 5.2 3.6 8.5s-1.2 6.2-3.6 8.5c-2.4-2.3-3.6-5.2-3.6-8.5s1.2-6.2 3.6-8.5Z" />
    </>
  ),
  target: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <circle cx="12" cy="12" r="4.8" />
      <circle cx="12" cy="12" r="1.2" fill="currentColor" stroke="none" />
    </>
  ),
  crown: <path d="m4 18-1.2-9L8 13l4-6.5L16 13l5.2-4L20 18H4Zm0 2.5h16" />,
  bell: (
    <>
      <path d="M6 16v-5a6 6 0 0 1 12 0v5l1.5 3h-15L6 16Z" />
      <path d="M10 21a2.2 2.2 0 0 0 4 0" />
    </>
  ),
  sun: (
    <>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2.5v2.5M12 19v2.5M2.5 12H5M19 12h2.5M5 5l1.8 1.8M17.2 17.2 19 19M19 5l-1.8 1.8M6.8 17.2 5 19" />
    </>
  ),
  moon: <path d="M20 14.5A8.5 8.5 0 0 1 9.5 4 8.5 8.5 0 1 0 20 14.5Z" />,
  info: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 11v5M12 7.8v.2" />
    </>
  ),
  file: (
    <>
      <path d="M7 3.5h7L19 8.5v12H7v-17Z" />
      <path d="M14 3.5v5h5M10 13h6M10 16.5h6" />
    </>
  ),
  lock: (
    <>
      <rect x="5" y="10.5" width="14" height="10" rx="2" />
      <path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5M12 15v2" />
    </>
  ),
  logout: (
    <>
      <path d="M14 4H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h7" />
      <path d="M10 12h10M16.5 8l4 4-4 4" />
    </>
  ),
  search: (<><circle cx="11" cy="11" r="6.5" /><path d="m16 16 5 5" /></>),
  sliders: (<><path d="M5 7h9M18 7h1M5 12h3M12 12h7M5 17h11M20 17h-1" /><circle cx="16" cy="7" r="2" /><circle cx="10" cy="12" r="2" /><circle cx="18" cy="17" r="2" /></>),
  star: <path d="m12 4 2.4 4.9 5.4.8-3.9 3.8.9 5.4L12 16.4l-4.8 2.5.9-5.4L4.2 9.7l5.4-.8L12 4Z" />,
  copy: (<><rect x="9" y="9" width="11" height="11" rx="2" /><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" transform="translate(2 1)" /></>),
  note: (<><path d="M6 3.5h9L19 7.5v13H6v-17Z" /><path d="M15 3.5v4h4M9 12h6M9 15.5h6" /></>),
  highlight: (<><path d="m14.5 4.5 5 5L10 19H5v-5l9.5-9.5Z" /><path d="m12.5 6.5 5 5M4 21h16" /></>),
  columns: (<><rect x="4" y="4" width="7" height="16" rx="1.5" /><rect x="13" y="4" width="7" height="16" rx="1.5" /></>),
  volume: (<><path d="M4 10v4h3.5L12 18V6l-4.5 4H4Z" /><path d="M15.5 9.5a4 4 0 0 1 0 5M18 7a7.5 7.5 0 0 1 0 10" /></>),
  pause: (<><path d="M8 5v14M16 5v14" /></>),
  x: (<><path d="m6 6 12 12M18 6 6 18" /></>),
  chevronLeft: <path d="m15 5-7 7 7 7" />,
  menu: (<><circle cx="5" cy="12" r="1.6" /><circle cx="12" cy="12" r="1.6" /><circle cx="19" cy="12" r="1.6" /></>),
  link: (<><path d="M10 14a4 4 0 0 0 6 0l3-3a4 4 0 1 0-6-6l-1.5 1.5" /><path d="M14 10a4 4 0 0 0-6 0l-3 3a4 4 0 1 0 6 6L12.5 17.5" /></>),
  trash: (<><path d="M4 7h16M9 7V4h6v3M6.5 7l1 13h9l1-13M10 11v6M14 11v6" /></>),
  languages: (
    <>
      <path d="M4 6h9M8.5 4v2c0 3.4-2.2 6.8-4.5 8.5M6 9.5c1.2 2.4 3.4 4.6 6 5.8" />
      <path d="m13.5 20 4-9 4 9M15 16.5h5" />
    </>
  )
};

export default function Icon({ name, size = 22, strokeWidth = 1.9, style }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      style={{ display: 'block', flexShrink: 0, ...style }}
    >
      {paths[name] || paths.sparkles}
    </svg>
  );
}
