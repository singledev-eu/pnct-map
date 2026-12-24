/**
 * The fake-door test's words (fakedoor.ts). They are here and not in strings.*.ts, so that a build with the test off
 * (the default) doesn't contain them: vite.config.ts sets __FAKE_DOOR__, and what only an "on" build uses is dropped.
 */
import type { Lang } from "./strings";

export interface FakeDoorStrings {
  /** The panel button, with the price ("€19" / "19 €"). */
  button: (price: string) => string;
  title: string;
  notYet: string;
  /** One sentence on what the report would hold; no datasets or dates promised. */
  contents: string;
  emailLabel: string;
  /** The consent checkbox. Changing it: bump CONSENT_TEXT_VERSION in api/handlers.ts. */
  consent: string;
  privacyLink: string;
  honeypotLabel: string;
  submit: string;
  sending: string;
  close: string;
  success: string;
  errorEmail: string;
  errorConsent: string;
  errorNetwork: string;
  /** The privacy note while the test is on (#about-privacy); {contact} is the mailto link. */
  privacy: { lead: string; body: string }[];
}

export const FAKE_DOOR_STRINGS: Record<Lang, FakeDoorStrings> = {
  en: {
    button: (price) => `Get the full land report: ${price}`,
    title: "Full land reports aren’t available yet",
    notYet: "We’re checking whether people want them before making them. Nothing is for sale and there’s nothing to pay.",
    contents: "A full report would put this map’s land check facts together with more planning data for the place, in one document.",
    emailLabel: "Email",
    consent: "Email me once when reports launch. Used only for this; deleted on request or after 12 months.",
    privacyLink: "Privacy note",
    honeypotLabel: "Leave this field empty",
    submit: "Notify me",
    sending: "Sending…",
    close: "Close",
    success: "Thanks, we’ll email you once.",
    errorEmail: "Enter a valid email address.",
    errorConsent: "Tick the box so we can email you.",
    errorNetwork: "That didn’t go through. Check your connection and try again.",
    privacy: [
      { lead: "Who runs this site:", body: "Mike Kostenko (singledev.eu). Contact: {contact}." },
      {
        lead: "What’s collected:",
        body: "only if you ask to hear when full land reports launch: your email, which button you used (land check, parish or concelho), the language, the parish or concelho code, and the time. Opening a land check, parish or concelho panel, and a click on that button, record the same without any email, once per panel per visit.",
      },
      { lead: "Why:", body: "to send you one email when reports launch, and to count how many people see the button and want the reports. Nothing else." },
      { lead: "How long:", body: "until reports launch and that email is sent, or 12 months at most; then it’s deleted." },
      { lead: "Deletion:", body: "write to {contact} from that address and it’s deleted." },
      {
        lead: "No tracking, no sharing:",
        body: "no cookies, no user IDs, no IP addresses or browser details are stored, and your email is never shared or sold. It’s stored with Cloudflare, which hosts this site. Visit counts come from Cloudflare Web Analytics, which sets no cookies.",
      },
    ],
  },
  pt: {
    button: (price) => `Obter o relatório completo do terreno: ${price}`,
    title: "Os relatórios completos do terreno ainda não estão disponíveis",
    notYet: "Estamos a ver se há interesse antes de os criar. Nada está à venda e não há nada a pagar.",
    contents: "Um relatório completo reuniria num só documento os dados da verificação do local deste mapa e mais informação de ordenamento do território para o sítio.",
    emailLabel: "E-mail",
    consent: "Enviem-me um e-mail, uma única vez, quando os relatórios forem lançados. Usado só para isto; apagado a pedido ou ao fim de 12 meses.",
    privacyLink: "Nota de privacidade",
    honeypotLabel: "Deixe este campo vazio",
    submit: "Avisem-me",
    sending: "A enviar…",
    close: "Fechar",
    success: "Obrigado, vamos enviar-lhe um único e-mail.",
    errorEmail: "Introduza um endereço de e-mail válido.",
    errorConsent: "Assinale a caixa para lhe podermos enviar o e-mail.",
    errorNetwork: "Não foi possível enviar. Verifique a ligação e tente novamente.",
    privacy: [
      { lead: "Quem gere este site:", body: "Mike Kostenko (singledev.eu). Contacto: {contact}." },
      {
        lead: "O que é recolhido:",
        body: "só se pedir para ser avisado quando os relatórios completos do terreno forem lançados: o seu e-mail, o botão que usou (verificação do local, freguesia ou concelho), o idioma, o código da freguesia ou do concelho e a hora. Abrir um painel de verificação do local, freguesia ou concelho, e um clique nesse botão, registam o mesmo sem qualquer e-mail, uma vez por painel em cada visita.",
      },
      { lead: "Para quê:", body: "para lhe enviar um único e-mail quando os relatórios forem lançados e para contar quantas pessoas veem o botão e querem os relatórios. Nada mais." },
      { lead: "Durante quanto tempo:", body: "até os relatórios serem lançados e esse e-mail ser enviado, ou 12 meses no máximo; depois é apagado." },
      { lead: "Apagar:", body: "escreva para {contact} a partir desse endereço e o e-mail é apagado." },
      {
        lead: "Sem rastreio nem partilha:",
        body: "sem cookies, sem identificadores de utilizador, sem endereços IP nem dados do navegador guardados, e o seu e-mail nunca é partilhado nem vendido. Fica guardado na Cloudflare, que aloja este site. As contagens de visitas vêm do Cloudflare Web Analytics, que não usa cookies.",
      },
    ],
  },
};
