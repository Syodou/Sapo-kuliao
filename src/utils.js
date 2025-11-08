export const sleep = (ms) => new Promise(r => setTimeout(r, ms));

export function ensureBoolean(opt, fallback = false) {
  if (typeof opt === 'boolean') return opt;
  if (typeof opt === 'string') {
    const v = opt.toLowerCase();
    if (['true','1','sí','si','yes','y'].includes(v)) return true;
    if (['false','0','no','n'].includes(v)) return false;
  }
  return fallback;
}

export function hasManageGuild(member) {
  return member?.permissions?.has?.('ManageGuild');
}
