/**
 * Throwaway probe for the Stream Deck +: does a pixmap in a custom layout show an SVG data URL,
 * and how small can text get on the touch strip? Rotate a dial to cycle the variants; press shows
 * which variant is on. Prints nothing but its own variant names.
 */
import streamDeck, { action, type DialRotateEvent, SingletonAction, type WillAppearEvent } from "@elgato/streamdeck";

declare const __PNG_URL__: string;

const svg = (body: string): string =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="200" height="100" viewBox="0 0 200 100"><rect width="200" height="100" fill="#0E1116"/>${body}</svg>`;

const text = (y: number, size: number, label: string): string =>
  `<text x="10" y="${y}" font-family="Helvetica, Arial, sans-serif" font-size="${size}" fill="#E6EDF3">${label}</text>`;

const SAMPLE =
  '<rect x="3" y="3" width="194" height="94" rx="10" fill="none" stroke="#E69F00" stroke-width="5"/>' +
  text(34, 18, "SVG · title 18 px") +
  text(58, 16, "state word 16 px") +
  text(80, 14, "detail 14 px · 3/7") +
  '<rect x="150" y="70" width="40" height="10" rx="3" fill="#56B4E9"/>';

const SIZES = svg(text(22, 12, "12 px Aa") + text(44, 14, "14 px Aa") + text(68, 16, "16 px Aa") + text(94, 20, "20 px Aa"));

const VARIANTS: { name: string; url: string }[] = [
  { name: "svg-base64", url: `data:image/svg+xml;base64,${Buffer.from(svg(SAMPLE)).toString("base64")}` },
  { name: "svg-utf8", url: `data:image/svg+xml;charset=utf8,${encodeURIComponent(svg(SAMPLE))}` },
  { name: "png", url: __PNG_URL__ },
  { name: "sizes", url: `data:image/svg+xml;base64,${Buffer.from(SIZES).toString("base64")}` },
];

const index = new Map<string, number>();

@action({ UUID: "dev.h2k.vibetribe-probe.strip" })
class StripProbe extends SingletonAction {
  override async onWillAppear(ev: WillAppearEvent): Promise<void> {
    if (!ev.action.isDial()) return;
    index.set(ev.action.id, 0);
    await ev.action.setFeedback({ canvas: VARIANTS[0].url });
  }

  override async onDialRotate(ev: DialRotateEvent): Promise<void> {
    const n = VARIANTS.length;
    const i = (((index.get(ev.action.id) ?? 0) + ev.payload.ticks) % n + n) % n;
    index.set(ev.action.id, i);
    streamDeck.logger.info(`variant ${VARIANTS[i].name}`);
    await ev.action.setFeedback({ canvas: VARIANTS[i].url });
  }
}

streamDeck.actions.registerAction(new StripProbe());
streamDeck.connect();
