import { QRCodeSVG } from 'qrcode.react';

export default function GameQRCode({ pin, size = 168 }) {
  const joinUrl = new URL('/join/' + pin, window.location.origin).href;
  const isLoopback = ['localhost', '127.0.0.1', '[::1]'].includes(window.location.hostname);

  return (
    <div className="inline-flex max-w-full flex-col items-center gap-2 rounded-2xl bg-white p-3.5 shadow-xl">
      <QRCodeSVG value={joinUrl} size={size} level="M" marginSize={4} title={'Join game ' + pin} />
      <a href={joinUrl} target="_blank" rel="noreferrer"
        className="rounded px-1 text-[11px] font-bold tracking-wide text-slate-700 underline focus-visible:outline">
        Scan or open join link #{pin}
      </a>
      {isLoopback && (
        <p className="max-w-[13rem] text-center text-xs text-slate-700">
          For phones, open the host screen using the server's Wi-Fi address.
        </p>
      )}
    </div>
  );
}
