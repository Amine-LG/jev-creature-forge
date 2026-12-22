// Stand-in for forge3d/glb.js (?mock=1).
export async function download(model, ph, title) { await new Promise(ok => setTimeout(ok, 200)); window.mockLog.push(`download ${model.key} ${title}`); }
