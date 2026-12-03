import React, { useEffect, useState } from 'react';
import { Award, Check, CheckCircle2, Copy, ExternalLink, FileDown, Loader2, ShieldCheck, X } from 'lucide-react';
import { usePlatform } from '../context/PlatformContext';
import type { Certificate } from '../types';
import { exportCertificatePdf, formatCertificateIsoDate } from '../utils/export';
import { generateCertificateQrDataUrl, getCertificateVerificationUrl } from '../utils/qr';

const CERT_BG_SRC = '/assets/aistudio/certificado-bg.jpg';
const CERT_LOGO_SRC = '/assets/aistudio/certificado-logo.png';
const DEFAULT_SIGNATURE_SRC = '/assets/aistudio/certificado-firma-default.png';

const CERTIFICATE_CSS = `
.dba-cert-root { container-type: inline-size; width: 100%; max-width: 999px; margin: 0 auto; }
.dba-cert-root .certificate {
  width: 100%;
  aspect-ratio: 999 / 707;
  position: relative;
  overflow: hidden;
  background: #ffffff;
  border: 1px solid #e5e7eb;
  border-radius: 8px;
  box-shadow: 0 12px 32px rgba(15, 23, 42, 0.08);
  color: #111827;
  font-family: var(--cert-body);
}
.dba-cert-root .cert-bg {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: fill;
  pointer-events: none;
  user-select: none;
  z-index: 0;
}
.dba-cert-root .cert-inner {
  position: relative;
  z-index: 1;
  width: 100%;
  height: 100%;
  padding: 4.1cqw 7.4cqw 4.8cqw;
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  box-sizing: border-box;
}
.dba-cert-root .cert-uuid {
  position: absolute;
  top: 6.2cqw;
  right: 7.5cqw;
  font-family: var(--cert-body);
  font-size: 1.18cqw;
  line-height: 1.5;
  padding: 0.2cqw 0;
  font-weight: 400;
  color: #374151;
  letter-spacing: 0.01em;
  max-width: 36cqw;
  text-align: right;
  word-break: break-all;
}
.dba-cert-root .logo {
  height: 12.2cqw;
  width: auto;
  display: block;
  margin: 0 auto;
  object-fit: contain;
}
.dba-cert-root .title {
  margin: 1.5cqw 0 0;
  font-family: var(--cert-serif);
  font-weight: 500;
  font-size: 3.05cqw;
  letter-spacing: 0.015em;
  line-height: 1.15;
  color: #0b1d48;
  text-transform: uppercase;
}
.dba-cert-root .certifies {
  margin: 1.7cqw 0 0;
  font-family: var(--cert-body);
  font-weight: 500;
  font-size: 1.65cqw;
  color: #1f2937;
}
.dba-cert-root .name {
  margin: 1.3cqw 0 0;
  font-family: var(--cert-serif);
  font-style: italic;
  font-weight: 500;
  font-size: 3.35cqw;
  line-height: 1.15;
  color: #0b1d48;
  max-width: 82cqw;
  overflow-wrap: anywhere;
  word-break: break-word;
}
.dba-cert-root .statement {
  margin: 1.35cqw auto 0;
  max-width: 59cqw;
  font-family: var(--cert-serif);
  font-weight: 400;
  font-size: 1.72cqw;
  line-height: 1.75;
  color: #374151;
  text-align: left;
}
.dba-cert-root .course {
  margin: 1.5cqw auto 0;
  max-width: 82cqw;
  font-family: var(--cert-serif);
  font-weight: 600;
  font-size: 2.25cqw;
  line-height: 1.3;
  color: #111827;
  overflow-wrap: anywhere;
  word-break: break-word;
}
.dba-cert-root .footer {
  margin-top: auto;
  width: 100%;
  display: grid;
  grid-template-columns: 30cqw 1fr 15.5cqw 7cqw 13cqw;
  align-items: end;
  padding: 0 0.8cqw 0.4cqw;
  box-sizing: border-box;
}
.dba-cert-root .sig-col {
  grid-column: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  padding-left: 1.4cqw;
}
.dba-cert-root .sig-img {
  height: 7.4cqw;
  width: auto;
  max-width: 100%;
  object-fit: contain;
  display: block;
  margin-bottom: -1.7cqw;
  position: relative;
  z-index: 1;
}
.dba-cert-root .sig-line {
  width: 100%;
  border-top: 1px solid #c5a75e;
  padding-top: 0.65cqw;
  display: flex;
  flex-direction: column;
  align-items: center;
}
.dba-cert-root .sig-name {
  font-family: var(--cert-serif);
  font-weight: 700;
  font-size: 1.48cqw;
  letter-spacing: 0.02em;
  color: #111827;
  text-transform: uppercase;
  line-height: 1.2;
}
.dba-cert-root .sig-role {
  margin-top: 0.35cqw;
  font-family: var(--cert-body);
  font-weight: 400;
  font-size: 1.42cqw;
  color: #1f2937;
}
.dba-cert-root .date-col {
  grid-column: 3;
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  padding-bottom: 1.5cqw;
}
.dba-cert-root .date-value {
  font-family: var(--cert-body);
  font-weight: 600;
  font-size: 1.48cqw;
  line-height: 1.35;
  color: #111827;
  padding-bottom: 0.7cqw;
  white-space: nowrap;
}
.dba-cert-root .date-line {
  width: 100%;
  border-top: 1px solid #c5a75e;
  padding-top: 0.5cqw;
  font-family: var(--cert-serif);
  font-size: 1.3cqw;
  color: #374151;
}
.dba-cert-root .qr-col {
  grid-column: 5;
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
}
.dba-cert-root .verify-label {
  font-family: var(--cert-body);
  font-size: 1.32cqw;
  color: #374151;
  margin-bottom: 0.6cqw;
}
.dba-cert-root .qr {
  width: 11.8cqw;
  height: 11.8cqw;
  background: #ffffff;
}
.dba-cert-root .qr img {
  width: 100%;
  height: 100%;
  display: block;
}
@page { size: 297mm 210mm; margin: 0; }
@media print {
  .dba-cert-root { max-width: none; width: 297mm; }
  .dba-cert-root .certificate { border: 0; border-radius: 0; box-shadow: none; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
}
`;

interface CertificateDocumentProps {
  certificate: Certificate;
  isSample?: boolean;
}

export const CertificateDocumentCard: React.FC<CertificateDocumentProps> = ({
  certificate,
}) => {
  const [qrDataUrl, setQrDataUrl] = useState<string>('');

  useEffect(() => {
    let cancelled = false;
    void generateCertificateQrDataUrl(certificate, 320).then((url) => {
      if (!cancelled) setQrDataUrl(url);
    });
    return () => {
      cancelled = true;
    };
  }, [certificate.id, certificate.verificationCode]);

  const instructorName = certificate.instructorName?.trim() || 'Javier Punil Ramirez';
  const signatureSrc = (certificate as Certificate & { instructorSignatureUrl?: string }).instructorSignatureUrl || DEFAULT_SIGNATURE_SRC;
  const issuedDate = formatCertificateIsoDate(certificate.issuedAt);
  const displayUuid = certificate.verificationCode || certificate.id;

  return (
    <div
      className="dba-cert-root"
      style={{
        ['--cert-serif' as string]: '"Lora", Georgia, "Times New Roman", serif',
        ['--cert-body' as string]: '"Inter", system-ui, -apple-system, "Segoe UI", Arial, sans-serif',
      }}
    >
      <link rel="preconnect" href="https://fonts.googleapis.com" />
      <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
      <link
        href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&family=Lora:ital,wght@0,400;0,500;0,600;0,700;1,500&display=swap"
        rel="stylesheet"
      />
      <style>{CERTIFICATE_CSS}</style>
      <main className="certificate" aria-label={`Certificado ${displayUuid}`}>
        <img className="cert-bg" src={CERT_BG_SRC} alt="" aria-hidden="true" />
        <div className="cert-inner">
          <div className="cert-uuid">{displayUuid}</div>

          <img className="logo" src={CERT_LOGO_SRC} alt="DB Academy" />

          <h1 className="title">CERTIFICADO OFICIAL DE FINALIZACIÓN</h1>

          <p className="certifies">Se certifica que / This certifies that</p>
          <p className="name">{certificate.studentName}</p>

          <p className="statement">
            ha completado satisfactoriamente el 100% de los módulos, prácticas y evaluaciones del programa:
          </p>
          <p className="course">{certificate.courseTitle}</p>

          <div className="footer">
            <div className="sig-col">
              <img className="sig-img" src={signatureSrc} alt={`Firma de ${instructorName}`} crossOrigin="anonymous" />
              <div className="sig-line">
                <strong className="sig-name">{instructorName}</strong>
                <span className="sig-role">Instructor · DB Academy R.D</span>
              </div>
            </div>

            <div className="date-col">
              <div className="date-value">{issuedDate}</div>
              <div className="date-line">Fecha de Emisión</div>
            </div>

            <div className="qr-col">
              <div className="verify-label">Verification:</div>
              <div className="qr">
                {qrDataUrl ? (
                  <img src={qrDataUrl} alt={`Código QR de verificación ${displayUuid}`} />
                ) : (
                  <div style={{ width: '100%', height: '100%' }} aria-hidden="true" />
                )}
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};

interface CertificatePreviewModalProps {
  certificate: Certificate;
  isSample?: boolean;
  onClose: () => void;
}

export const CertificatePreviewModal: React.FC<CertificatePreviewModalProps> = ({
  certificate,
  isSample = false,
  onClose,
}) => {
  const { setActiveView } = usePlatform();
  const [downloading, setDownloading] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  const verifyUrl = getCertificateVerificationUrl(certificate);

  const handleDownload = async () => {
    setDownloading(true);
    try {
      await exportCertificatePdf(certificate);
    } finally {
      setDownloading(false);
    }
  };

  const handleCopyVerifyLink = async () => {
    try {
      await navigator.clipboard.writeText(verifyUrl);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      // Fallback ignored if clipboard denied
    }
  };

  const handleOpenVerification = () => {
    const code = certificate.verificationCode || certificate.id;
    const url = `/verificar/${encodeURIComponent(code)}`;
    if (typeof window !== 'undefined') {
      window.open(url, '_blank', 'noopener,noreferrer');
    }
  };

  void setActiveView; // kept for interface stability if needed

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-slate-950/80 backdrop-blur-sm overflow-y-auto">
      <div className="relative w-full max-w-4xl rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] shadow-2xl p-4 sm:p-6 space-y-4 my-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="p-2 rounded-lg bg-blue-600/10 text-blue-600 dark:text-blue-400">
              <Award className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                <span>Vista Previa del Certificado Oficial</span>
                {isSample && (
                  <span className="rounded bg-amber-100 dark:bg-amber-950/50 border border-amber-300 dark:border-amber-800 px-2 py-0.5 text-[10px] font-semibold text-amber-800 dark:text-amber-300">
                    Muestra Administrador
                  </span>
                )}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                {certificate.courseTitle} · {certificate.studentName}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void handleCopyVerifyLink()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors min-h-[38px]"
            >
              {copiedLink ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedLink ? 'Enlace QR copiado' : 'Copiar enlace QR'}</span>
            </button>
            <button
              type="button"
              disabled={downloading}
              onClick={() => void handleDownload()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0052CC] hover:bg-[#0747A6] disabled:opacity-60 px-3.5 py-2 text-xs font-semibold text-white transition-colors min-h-[38px]"
            >
              {downloading ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileDown className="w-4 h-4" />}
              <span>{downloading ? 'Generando PDF...' : 'Descargar PDF con Logo y QR'}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar vista previa"
              className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <CertificateDocumentCard certificate={certificate} isSample={isSample} />

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400 pt-1">
          <span className="inline-flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4 text-emerald-500" />
            <span>Incluye QR verificable directamente contra la base de datos de DB Academy R.D</span>
          </span>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={handleOpenVerification}
              className="inline-flex items-center gap-1 font-semibold text-[#0052CC] dark:text-cyan-400 hover:underline"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>Probar enlace del QR</span>
            </button>
            <span className="inline-flex items-center gap-1.5 font-mono">
              <ShieldCheck className="w-4 h-4 text-blue-500" />
              <span>{certificate.verificationCode}</span>
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
