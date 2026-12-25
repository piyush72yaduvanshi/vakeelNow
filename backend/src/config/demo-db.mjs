import { DatabaseSync } from 'node:sqlite';
import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
export function hashPassword(p,salt=randomBytes(16).toString('hex')) {return salt+':'+scryptSync(p,salt,64).toString('hex')}
export function checkPassword(p,hash) {try{const [s,v]=hash.split(':');return timingSafeEqual(Buffer.from(v,'hex'),Buffer.from(hashPassword(p,s).split(':')[1],'hex'))}catch{return false}}
export function openDB(path){
 if(path!==':memory:')mkdirSync(dirname(path),{recursive:true});
 const d=new DatabaseSync(path);d.exec(`
 PRAGMA foreign_keys=ON; PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000;
 CREATE TABLE IF NOT EXISTS offices(id TEXT PRIMARY KEY,name TEXT NOT NULL,city TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS users(id TEXT PRIMARY KEY, email TEXT UNIQUE NOT NULL, name TEXT NOT NULL, role TEXT CHECK(role IN ('client','advocate','admin')) NOT NULL, office_id TEXT REFERENCES offices(id), verified INTEGER NOT NULL DEFAULT 0, password_hash TEXT NOT NULL, created_at TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS sessions(token_hash TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id),expires INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS requests(id TEXT PRIMARY KEY,client_id TEXT NOT NULL REFERENCES users(id),office_id TEXT NOT NULL REFERENCES offices(id),advocate_id TEXT REFERENCES users(id),service TEXT NOT NULL,court TEXT NOT NULL,hearing_date TEXT NOT NULL,summary TEXT NOT NULL,scope TEXT NOT NULL DEFAULT '',status TEXT NOT NULL CHECK(status IN ('submitted','proposed','confirmed','completed','declined','cancelled')),consented_at TEXT NOT NULL,created_at TEXT NOT NULL,updated_at TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS events(id INTEGER PRIMARY KEY AUTOINCREMENT,request_id TEXT REFERENCES requests(id),actor_id TEXT NOT NULL REFERENCES users(id),kind TEXT NOT NULL,detail TEXT NOT NULL,created_at TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS messages(id INTEGER PRIMARY KEY AUTOINCREMENT,request_id TEXT NOT NULL REFERENCES requests(id),actor_id TEXT NOT NULL REFERENCES users(id),body TEXT NOT NULL,created_at TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS documents(id TEXT PRIMARY KEY,request_id TEXT NOT NULL REFERENCES requests(id),actor_id TEXT NOT NULL REFERENCES users(id),name TEXT NOT NULL,content TEXT NOT NULL,size INTEGER NOT NULL,created_at TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS tickets(id TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id),request_id TEXT REFERENCES requests(id),category TEXT NOT NULL,body TEXT NOT NULL,status TEXT NOT NULL DEFAULT 'open' CHECK(status IN ('open','resolved')),response TEXT NOT NULL DEFAULT '',created_at TEXT NOT NULL,updated_at TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS audit(id INTEGER PRIMARY KEY AUTOINCREMENT,actor_id TEXT NOT NULL REFERENCES users(id),action TEXT NOT NULL,target_id TEXT NOT NULL,created_at TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS demo_tasks(id TEXT PRIMARY KEY,matter_id TEXT NOT NULL REFERENCES requests(id),owner_id TEXT NOT NULL REFERENCES users(id),title TEXT NOT NULL,priority TEXT NOT NULL,due_date TEXT,status TEXT NOT NULL DEFAULT 'todo',version INTEGER NOT NULL DEFAULT 1,updated_at TEXT NOT NULL);
 CREATE INDEX IF NOT EXISTS demo_tasks_owner ON demo_tasks(owner_id,updated_at DESC);
 CREATE INDEX IF NOT EXISTS requests_client ON requests(client_id,updated_at);
 CREATE INDEX IF NOT EXISTS requests_office ON requests(office_id,updated_at);
 CREATE INDEX IF NOT EXISTS events_request ON events(request_id,id);
 CREATE INDEX IF NOT EXISTS messages_request ON messages(request_id,id);
 `);
 const now=new Date().toISOString();
 const offices=[['office-jhs','Demo Legal Office','Jhansi'],['office-lko','Demo North Office','Lucknow']]; const oi=d.prepare('INSERT OR IGNORE INTO offices VALUES(?,?,?)');for(const o of offices)oi.run(...o);
 const users=[['client-1','client@vakeelnow.demo','Aarav (Demo)','client','office-jhs',1],['advocate-1','advocate@vakeelnow.demo','Adv. Meera (Demo)','advocate','office-jhs',1],['admin-1','admin@vakeelnow.demo','Operations (Demo)','admin',null,1],['pending-1','pending@vakeelnow.demo','Adv. Review Candidate','advocate','office-jhs',0],['client-2','other@vakeelnow.demo','Other Client (Demo)','client','office-lko',1],['advocate-2','north@vakeelnow.demo','North Counsel (Demo)','advocate','office-lko',1]];
 const insert=d.prepare('INSERT OR IGNORE INTO users VALUES(?,?,?,?,?,?,?,?)');
 for(const u of users)insert.run(...u,hashPassword('DemoOnly@123'),now);
 return d;
}
