-- ローカルの PostgreSQL で RLS を確認するテスト。実行方法は README を参照。
-- 各ケースの期待結果は \echo の行に記載。
\set ON_ERROR_STOP 0
insert into auth.users (id,email,raw_user_meta_data) values
 ('00000000-0000-0000-0000-00000000000a','a@x','{"name":"管理者","role":"admin"}'),
 ('00000000-0000-0000-0000-00000000000b','l@x','{"name":"パトリ"}'),
 ('00000000-0000-0000-0000-00000000000c','m@x','{"name":"団員S"}'),
 ('00000000-0000-0000-0000-00000000000d','n@x','{"name":"団員A"}');
update profiles set role='admin' where id='00000000-0000-0000-0000-00000000000a';
update profiles set role='part_leader', part_id=(select id from parts where name='ソプラノ') where id='00000000-0000-0000-0000-00000000000b';
update profiles set part_id=(select id from parts where name='ソプラノ') where id='00000000-0000-0000-0000-00000000000c';
update profiles set part_id=(select id from parts where name='アルト') where id='00000000-0000-0000-0000-00000000000d';
select name, role from profiles order by name;
set role authenticated;
-- member C
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000c';
\echo '--- member: see contacts (expect 1)'
select count(*) from member_contacts;
\echo '--- member: escalate role (expect error)'
update profiles set role='admin' where id=auth.uid();
\echo '--- member: rename self (expect UPDATE 1)'
update profiles set name='団員S2' where id=auth.uid();
\echo '--- member: create event (expect RLS error)'
insert into events (title, starts_at) values ('x', now());
-- admin
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';
insert into events (id,title, starts_at) values ('10000000-0000-0000-0000-000000000001','練習', now()+interval '1 day');
insert into concerts (id,name) values ('20000000-0000-0000-0000-000000000001','定期演奏会');
insert into songs (id,concert_id,title) values ('30000000-0000-0000-0000-000000000001','20000000-0000-0000-0000-000000000001','曲1'),('30000000-0000-0000-0000-000000000002','20000000-0000-0000-0000-000000000001','曲2');
-- member C answers, member D answers
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000c';
insert into attendances (event_id, profile_id, status) values ('10000000-0000-0000-0000-000000000001', auth.uid(), 'present');
\echo '--- member C: answer for D (expect RLS error)'
insert into attendances (event_id, profile_id, status) values ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000d', 'present');
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000d';
insert into attendances (event_id, profile_id, status) values ('10000000-0000-0000-0000-000000000001', auth.uid(), 'absent');
-- leader
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000b';
\echo '--- leader: sees attendances (expect 1: C only)'
select count(*) from attendances;
\echo '--- leader: proxy answer for self-part member (expect UPDATE 1) and other part (expect 0)'
update attendances set status='late' where profile_id='00000000-0000-0000-0000-00000000000c';
update attendances set status='late' where profile_id='00000000-0000-0000-0000-00000000000d';
insert into ad_sessions (id, concert_id, part_id, held_on, first_slot, last_slot, max_slots_per_person) values ('40000000-0000-0000-0000-000000000001','20000000-0000-0000-0000-000000000001',(select id from parts where name='ソプラノ'), current_date, 1, 3, 1);
\echo '--- leader: alto session (expect RLS error)'
insert into ad_sessions (concert_id, part_id, held_on, first_slot, last_slot) values ('20000000-0000-0000-0000-000000000001',(select id from parts where name='アルト'), current_date, 1, 3);
insert into ad_session_songs values ('40000000-0000-0000-0000-000000000001','30000000-0000-0000-0000-000000000001');
-- reservations
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000c';
insert into ad_reservations (ad_session_id, profile_id, slot_no, song_id) values ('40000000-0000-0000-0000-000000000001', auth.uid(), 2, '30000000-0000-0000-0000-000000000001');
\echo '--- over limit (expect error)'
insert into ad_reservations (ad_session_id, profile_id, slot_no, song_id) values ('40000000-0000-0000-0000-000000000001', auth.uid(), 3, '30000000-0000-0000-0000-000000000001');
\echo '--- song not in session (expect error)'
update ad_reservations set song_id='30000000-0000-0000-0000-000000000002' where profile_id=auth.uid();
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000d';
\echo '--- alto member reserves soprano session (expect RLS error)'
insert into ad_reservations (ad_session_id, profile_id, slot_no, song_id) values ('40000000-0000-0000-0000-000000000001', auth.uid(), 2, '30000000-0000-0000-0000-000000000001');
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000b';
insert into ad_reservations (ad_session_id, profile_id, slot_no, song_id) values ('40000000-0000-0000-0000-000000000001', auth.uid(), 2, '30000000-0000-0000-0000-000000000001');
insert into ad_results (profile_id, song_id) values ('00000000-0000-0000-0000-00000000000c','30000000-0000-0000-0000-000000000001'),('00000000-0000-0000-0000-00000000000c','30000000-0000-0000-0000-000000000002');
\echo '--- leader passes alto member (expect RLS error)'
insert into ad_results (profile_id, song_id) values ('00000000-0000-0000-0000-00000000000d','30000000-0000-0000-0000-000000000001');
select p.name, a.song_count, a.passed_count, a.on_stage from ad_progress a join profiles p on p.id=a.profile_id order by p.name;
select slot_no, reservation_count from ad_slot_groups;
-- 回答締切
reset role;
update events set rsvp_deadline = now() - interval '1 hour' where id='10000000-0000-0000-0000-000000000001';
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000c';
\echo '--- member: change answer after deadline (expect UPDATE 0)'
update attendances set status='absent' where profile_id=auth.uid();
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000b';
\echo '--- leader: proxy after deadline (expect UPDATE 1)'
update attendances set status='absent' where profile_id='00000000-0000-0000-0000-00000000000c';
