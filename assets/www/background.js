// Sarathi Studio — background tasks (scheduler, due alarm, macros)
// Runs in AntiGem's invisible background page with the full SDK.
import {
  loadState,
  saveState,
  runScheduler,
  runDueMacros,
  syncDueAlarm,
  addAudit,
} from './js/core.js';

async function runSchedulerTick(reason) {
  const state = loadState();
  try {
    const res = await runScheduler(state, { source: 'background' });
    console.log(`scheduler (${reason}): due=${res.due} published=${res.published} failed=${res.failed}`);
  } catch (e) {
    addAudit(state, 'error', `Background scheduler failed: ${e?.message || e}`);
  }
  saveState(state);
  await syncDueAlarm(state);
}

AntiGem.background.on('sarathi-scheduler', async (task) => {
  await runSchedulerTick(task?.reason || 'schedule');
});

AntiGem.background.on('sarathi-due', async (task) => {
  await runSchedulerTick(task?.reason || 'alarm');
  const state = loadState();
  let device = null;
  try {
    device = await AntiGem.device.status();
  } catch (e) {
    /* status not always available; macros that don't need it still run */
  }
  const ran = await runDueMacros(state, Date.now(), device);
  if (ran.length) saveState(state);
});

AntiGem.background.on('sarathi-macros', async (task) => {
  const state = loadState();
  let device = null;
  try {
    device = await AntiGem.device.status();
  } catch (e) {
    /* battery/charging triggers simply skip when status is unknown */
  }
  try {
    const ran = await runDueMacros(state, Date.now(), device);
    console.log(`macros (${task?.reason || 'schedule'}): ran=${ran.length}`);
  } catch (e) {
    addAudit(state, 'error', `Background macros failed: ${e?.message || e}`);
  }
  saveState(state);
});
