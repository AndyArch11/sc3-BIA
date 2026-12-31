const fixedCodes = {
  UTC: '+00:00',
  GMT: '+00:00',
  AEST: '+10:00',
  AEDT: '+11:00',
  ACST: '+09:30',
  ACDT: '+10:30',
  ACWST: '+08:45',
  AWST: '+08:00',
  AWDT: '+09:00',
  CXT: '+07:00',
  LHST: '+10:30',
  LHDT: '+11:00',
  NFT: '+11:00',
  NFDT: '+12:00',
  NZST: '+12:00',
  NZDT: '+13:00',
  CHAST: '+12:45',
  CHADT: '+13:45',
};

export const supportedTimeZoneCodes = Object.keys(fixedCodes).join(', ');
export const measurementTimeZoneAssumptions = 'The measurement time zone is recorded only. It is not applied to downtime estimates or maintenance overlap calculations. IANA zones may observe daylight saving; fixed offsets and codes do not switch automatically.';

export const getMeasurementTimeZoneInfo = value => {
  const text = typeof value === 'string' ? value.trim() : '';
  if (!text) return { valid: true, description: 'Not specified.' };

  const code = text.toUpperCase();
  if (Object.hasOwn(fixedCodes, code)) {
    return { valid: true, description: `${code} is fixed at UTC${fixedCodes[code]}; it does not switch for daylight saving.` };
  }

  const offset = /^UTC([+-])(\d{2}):(\d{2})$/i.exec(text);
  if (offset) {
    const hours = Number(offset[2]);
    const minutes = Number(offset[3]);
    if (hours <= 14 && minutes < 60 && (hours !== 14 || minutes === 0)) {
      return { valid: true, description: `UTC${offset[1]}${offset[2]}:${offset[3]} is a fixed offset; it does not switch for daylight saving.` };
    }
    return { valid: false, description: 'Enter a UTC offset between UTC-14:00 and UTC+14:00, with valid minutes.' };
  }

  if (/^[A-Za-z][A-Za-z0-9._+-]*(?:\/[A-Za-z0-9._+-]+)+$/.test(text)) {
    if (typeof Intl === 'undefined' || typeof Intl.DateTimeFormat !== 'function') {
      return { valid: false, description: 'This browser cannot validate IANA time zones. Use a UTC offset or supported code.' };
    }
    try {
      new Intl.DateTimeFormat('en', { timeZone: text });
      const etcOffset = /^Etc\/GMT([+-])(\d{1,2})$/i.exec(text);
      if (etcOffset) {
        const sign = etcOffset[1] === '+' && Number(etcOffset[2]) !== 0 ? '-' : '+';
        return { valid: true, description: `IANA time zone; Etc/GMT signs are reversed, so this is fixed at UTC${sign}${etcOffset[2].padStart(2, '0')}:00 and does not switch for daylight saving.` };
      }
      return { valid: true, description: 'IANA time zone; daylight-saving rules may apply, but are not calculated by this app.' };
    } catch (error) {
      if (error instanceof RangeError) return { valid: false, description: 'IANA time zone is invalid or unsupported by this browser.' };
      throw error;
    }
  }

  return { valid: false, description: 'Unknown or ambiguous time zone. Use an IANA area/city, UTC+HH:MM offset, or supported code.' };
};

export const formatMeasurementTimeZone = value => {
  const text = typeof value === 'string' ? value.trim() : '';
  if (!text) return 'Not specified';
  return getMeasurementTimeZoneInfo(text).valid ? text : `${text} (unverified)`;
};
