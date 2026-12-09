import { QRCodeSVG } from 'qrcode.react';

export default function GameQRCode({ pin, size = 168 }) {
  const joinUrl = `${window.location.origin}/join/${pin}`;

  return (
    <div className="inline-flex flex-col items-center gap-2 rounded-2xl bg-white p-3.5 shadow-xl">
      <QRCodeSVG value={joinUrl} size={size} level="M" includeMargin={false} />
      <p className="text-[11px] font-bold tracking-wide text-slate-700">Scan to Join #{pin}</p>
    </div>
  );
}
