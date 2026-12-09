/* Logos of businesses we've built for, artwork exactly as supplied. Each sits
   on a card of one size; a logo that came on its own background gets a card in
   that colour, so its box reads as the card rather than a rectangle of random
   size, and transparent logos sit on the site's dark card. Two slow, endless rows running in opposite directions; each
   row is rendered twice so the loop has no seam, and the second copy is
   hidden from screen readers. */
const LOGOS: { src: string; name: string; bg?: string; tall?: boolean }[] = [
  { src: "/clients/tene.webp", name: "טנא הפקות", bg: "#fff" },
  { src: "/clients/topup.webp", name: "TopUp"  },
  { src: "/clients/mora-gili.webp", name: "The Mora Gili"  },
  { src: "/clients/berger.webp", name: "Berger", bg: "#fff" },
  { src: "/clients/ayala-events.webp", name: "Ayala Events"  },
  { src: "/clients/nirel.webp", name: "Nirel", bg: "#071a35" },
  { src: "/clients/teri-weiss.webp", name: "טרי וייס", bg: "#fff" },
  { src: "/clients/academy.webp", name: "האקדמיה לקולינריה"  },
  { src: "/clients/nechami.webp", name: "נחמי ריבלין", bg: "#fff", tall: true },
  { src: "/clients/bekitzur.webp", name: "בקיצור", bg: "#fff" },
  { src: "/clients/malchuta.webp", name: "מלכותא", bg: "#b9a387", tall: true },
  { src: "/clients/music-mail.webp", name: "מיוזיק מייל", bg: "#fff" },
  { src: "/clients/pitgam.webp", name: "פתגם"  },
  { src: "/clients/ch.webp", name: "CH", bg: "#ef584d" },
];

const ROWS = [LOGOS.slice(0, 7), LOGOS.slice(7)];

export function ClientLogos({ title }: { title: string }) {
  return (
    <section className="clogos reveal" aria-label={title}>
      <div className="clogos-t">{title}</div>
      {ROWS.map((row, r) => (
        <div className="clogos-view" key={r}>
          <div className={r === 1 ? "clogos-track rev" : "clogos-track"}>
            {[0, 1].map((copy) =>
              row.map((l) => (
                <div className={l.tall ? "clogo tall" : "clogo"} style={l.bg ? { background: l.bg, borderColor: "transparent" } : undefined} key={`${copy}-${l.src}`} aria-hidden={copy === 1 || undefined}>
                  <img src={l.src} alt={copy === 0 ? l.name : ""} loading="lazy" decoding="async" />
                </div>
              ))
            )}
          </div>
        </div>
      ))}
    </section>
  );
}
