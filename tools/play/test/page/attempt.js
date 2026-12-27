export const attempt = async (what) => { try { await what(); return 'kept'; } catch (e) { return e.name === 'SecurityError' ? 'refused' : String(e); } };
