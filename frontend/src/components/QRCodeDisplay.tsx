import { QRCodeSVG } from "qrcode.react";

interface QRCodeDisplayProps {
  value: string;
  bookingReference: string;
  cancelled?: boolean;
  size?: number;
}

export function QRCodeDisplay({
  value,
  bookingReference,
  cancelled = false,
  size = 152,
}: QRCodeDisplayProps) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-slate-200 bg-white p-4">
      <div className={cancelled ? "opacity-30 grayscale" : ""}>
        <QRCodeSVG
          value={value}
          size={size}
          level="M"
          includeMargin={false}
          bgColor="#FFFFFF"
          fgColor="#0F172A"
        />
      </div>
      <p className="mt-3 font-mono text-xs font-semibold tracking-wider text-[#0F172A]">
        {bookingReference}
      </p>
    </div>
  );
}
