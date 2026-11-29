import { whatsappLink } from "@/data/gym";
import { Icon } from "./Icon";

export function WhatsAppFloat() {
  return (
    <a
      href={whatsappLink("Hi Strong Fitness Club!")}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Chat with us on WhatsApp"
      className="fixed right-4 bottom-4 z-40 flex items-center gap-2 rounded-full border border-white/15 bg-[#111] py-1.5 pr-1.5 pl-4 text-sm font-medium shadow-pop transition-colors hover:border-brand sm:right-6 sm:bottom-6"
    >
      <span className="hidden sm:inline">WhatsApp us</span>
      <span className="grid h-9 w-9 place-items-center rounded-full bg-brand text-ink">
        <Icon name="whatsapp" className="h-5 w-5" />
      </span>
    </a>
  );
}
