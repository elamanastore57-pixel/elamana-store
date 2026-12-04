import { MessageCircle, Phone } from 'lucide-react';
import { STORE_CONTACTS } from '../utils/format';

export function FloatingContactButtons() {
  const { phone, whatsappUrl } = STORE_CONTACTS.sales;

  return (
    <div
      className="fixed bottom-4 right-4 z-40 flex flex-col items-center gap-2.5 pointer-events-none"
      aria-label="أزرار المبيعات السريعة"
    >
      <a
        href={whatsappUrl}
        target="_blank"
        rel="noopener noreferrer"
        title={`واتساب المبيعات: ${phone}`}
        aria-label={`واتساب المبيعات ${phone}`}
        className="pointer-events-auto w-11 h-11 rounded-full bg-[#15803D] text-white shadow-lg ring-2 ring-white/85 dark:ring-[#081831] hover:bg-[#166534] active:scale-95 transition-[transform,background-color] duration-150 flex items-center justify-center shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E3A8A]"
      >
        <MessageCircle className="w-5 h-5 shrink-0" strokeWidth={2} />
      </a>

      <a
        href={`tel:${phone}`}
        title={`اتصال المبيعات: ${phone}`}
        aria-label={`اتصال المبيعات ${phone}`}
        className="pointer-events-auto w-11 h-11 rounded-full bg-[#1E3A8A] text-white shadow-lg ring-2 ring-white/85 dark:ring-[#081831] hover:bg-[#DC2626] active:scale-95 transition-[transform,background-color] duration-150 flex items-center justify-center shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#DC2626]"
      >
        <Phone className="w-5 h-5 shrink-0" strokeWidth={2} />
      </a>
    </div>
  );
}
