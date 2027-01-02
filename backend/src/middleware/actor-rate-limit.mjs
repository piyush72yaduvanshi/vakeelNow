import {ApiError} from '../module/tenant/requests/requests.domain.mjs';
// DB clock, atomic increment, fixed minute window. No per-request rows or IP tracking.
// Denied writes do not increment or expose counters belonging to other actors.
export async function consumeActorBudget(db,actor,bucket,limit){
 if(!['assistant','documents','messages','support','activity','matter_documents','uploads'].includes(bucket)||!Number.isInteger(limit)||limit<1||limit>10000)throw Error('Invalid rate policy');
 const result=await db.query(`INSERT INTO actor_rate_limits(office_id,actor_id,bucket,window_start,hits)
 VALUES($1,$2,$3,date_trunc('minute',statement_timestamp()),1)
 ON CONFLICT(office_id,actor_id,bucket) DO UPDATE SET
 window_start=EXCLUDED.window_start,
 hits=CASE WHEN actor_rate_limits.window_start<EXCLUDED.window_start THEN 1 ELSE actor_rate_limits.hits+1 END
 WHERE actor_rate_limits.window_start<EXCLUDED.window_start OR
 (actor_rate_limits.window_start=EXCLUDED.window_start AND actor_rate_limits.hits<$4)
 RETURNING hits`,[actor.officeId,actor.userId,bucket,limit]);
 if(result.rowCount!==1)throw new ApiError(429,'RATE_LIMITED','Try again in the next minute.');
}
