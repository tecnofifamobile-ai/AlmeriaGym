// Coalesce bursts and retain notifications received while a scan is running.
export function refreshSignal(now = Date.now) {
  let generation = 1, completed = 0, last = 0;
  return {
    request() { generation++; },
    due() { return generation !== completed || now() - last >= 300000; },
    begin() { return generation; },
    done(ticket) { completed = ticket; last = now(); },
  };
}
