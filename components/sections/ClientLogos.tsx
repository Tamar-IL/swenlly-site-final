/* Logos of businesses we've built for. A slow, endless strip: the list is
   rendered twice so the loop has no seam, and the second copy is hidden from
   screen readers. Each logo sits on a white tile, since most arrived as
   dark artwork or on a white background of their own. */
const LOGOS = [
  { src: "/clients/tene.webp", name: "טנא הפקות" },
  { src: "/clients/topup.webp", name: "TopUp" },
  { src: "/clients/mora-gili.webp", name: "The Mora Gili" },
  { src: "/clients/berger.webp", name: "Berger" },
  { src: "/clients/ayala-events.webp", name: "Ayala Events" },
  { src: "/clients/nirel.webp", name: "Nirel" },
  { src: "/clients/teri-weiss.webp", name: "טרי וייס" },
  { src: "/clients/academy.webp", name: "האקדמיה לקולינריה" },
  { src: "/clients/nechami.webp", name: "נחמי ריבלין" },
  { src: "/clients/bekitzur.webp", name: "בקיצור" },
  { src: "/clients/malchuta.webp", name: "מלכותא" },
  { src: "/clients/music-mail.webp", name: "מיוזיק מייל" },
  { src: "/clients/pitgam.webp", name: "פתגם" },
  { src: "/clients/ch.webp", name: "CH" },
];

export function ClientLogos({ title }: { title: string }) {
  return (
    <section className="clogos reveal" aria-label={title}>
      <div className="clogos-t">{title}</div>
      <div className="clogos-view">
        <div className="clogos-track">
          {[0, 1].map((copy) =>
            LOGOS.map((l) => (
              <div className="clogo" key={`${copy}-${l.src}`} aria-hidden={copy === 1 || undefined}>
                <img src={l.src} alt={copy === 0 ? l.name : ""} loading="lazy" decoding="async" />
              </div>
            ))
          )}
        </div>
      </div>
    </section>
  );
}
