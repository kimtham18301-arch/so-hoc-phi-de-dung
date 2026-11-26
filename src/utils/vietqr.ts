import QRCode from 'qrcode';
import { TeacherProfile } from '../types';
import { buildTransferDescription } from './format';

export const BANK_BINS: Record<string, string> = {
  MB: '970422',
  VCB: '970436',
  TCB: '970407',
  ACB: '970416',
  BIDV: '970418',
  CTG: '970415',
  VPB: '970432',
  TPB: '970423',
  STB: '970403',
  VBA: '970405',
  VIB: '970441',
  HDB: '970437',
  SHB: '970443',
  MSB: '970426',
  OCB: '970448',
};

function tlv(id: string, value: string): string {
  const len = String(value.length).padStart(2, '0');
  return `${id}${len}${value}`;
}

function crc16CcittFalse(str: string): string {
  let crc = 0xffff;
  for (let i = 0; i < str.length; i++) {
    crc ^= str.charCodeAt(i) << 8;
    for (let j = 0; j < 8; j++) {
      if ((crc & 0x8000) !== 0) {
        crc = ((crc << 1) ^ 0x1021) & 0xffff;
      } else {
        crc = (crc << 1) & 0xffff;
      }
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}

export function buildVietQRPayload(
  profile: TeacherProfile,
  amount: number,
  studentName: string,
  monthStr: string,
  packageSessions?: number
): string {
  const bin = BANK_BINS[profile.bankCode];
  const cleanAccount = profile.bankAccountNo.replace(/\s+/g, '');
  if (!bin || !cleanAccount) return '';

  const safeAmount = Math.max(0, Math.round(amount));
  const rawInfo = buildTransferDescription(
    profile,
    studentName,
    monthStr,
    packageSessions
  )
    .replace(/[^a-zA-Z0-9 ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 48);

  const payloadFormat = tlv('00', '01');
  const initMethod = tlv('01', safeAmount > 0 ? '12' : '11');
  const beneficiary = tlv('00', bin) + tlv('01', cleanAccount);
  const merchantAccount = tlv(
    '38',
    tlv('00', 'A000000727') + tlv('01', beneficiary) + tlv('02', 'QRIBFTTA')
  );
  const currency = tlv('53', '704');
  const amountField = safeAmount > 0 ? tlv('54', String(safeAmount)) : '';
  const country = tlv('58', 'VN');
  const additionalData = rawInfo ? tlv('62', tlv('08', rawInfo)) : '';

  const withoutCrc =
    payloadFormat +
    initMethod +
    merchantAccount +
    currency +
    amountField +
    country +
    additionalData +
    '6304';

  return withoutCrc + crc16CcittFalse(withoutCrc);
}

export async function generateVietQRDataUrl(
  profile: TeacherProfile,
  amount: number,
  studentName: string,
  monthStr: string,
  packageSessions?: number
): Promise<string> {
  const payload = buildVietQRPayload(
    profile,
    amount,
    studentName,
    monthStr,
    packageSessions
  );
  if (!payload) return '';
  return QRCode.toDataURL(payload, {
    width: 320,
    margin: 1,
    errorCorrectionLevel: 'M',
    color: {
      dark: '#1e1b4b',
      light: '#ffffff',
    },
  });
}
