const n = Number(process.argv[2] || 300);
const r = await fetch(`http://localhost:${process.env.PORT || 8787}/api/traffic`, {
  method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ users: n }) });
console.log(r.status, await r.json());
