import { test } from 'node:test';
import assert from 'node:assert/strict';
import { matchesSecret, emailAllowed, validToken, parseApproval, escapeTicketHtml } from './christmas-ticket-security.ts';
import { safeReturnPath } from './christmas-return-path.ts';
test('staff access fails closed and exact allowlist matching ignores case',()=>{
 assert.equal(emailAllowed('staff@example.com',undefined),false);
 assert.equal(emailAllowed('Staff@example.com','admin@example.com, staff@example.com'),true);
 assert.equal(emailAllowed('staff@example.com.attacker.test','staff@example.com'),false);
});
test('approval endpoint requires a configured strong secret',()=>{
 assert.equal(matchesSecret(null,undefined),false);assert.equal(matchesSecret('short','short'),false);
 assert.equal(matchesSecret('Bearer '+'a'.repeat(25),'Bearer '+'a'.repeat(25)),false);
 assert.equal(matchesSecret('a'.repeat(32),'a'.repeat(32)),true);assert.equal(matchesSecret('b'.repeat(32),'a'.repeat(32)),false);
});
test('login return paths cannot navigate off site or into an arbitrary public path',()=>{
 for(const s of ['//evil.test','https://evil.test','/check-in\\evil','/administer','/donate','/check-in\n']) assert.equal(safeReturnPath(s),'/admin');
 assert.equal(safeReturnPath('/check-in/abc'),'/check-in/abc');
});
test('tokens and approval callbacks validate required identity and timestamps',()=>{
 assert.equal(validToken('a'.repeat(64)),true);assert.equal(validToken('CC26-12345678'),false);
 const input={confirmationCode:'CC26-12345678',eventDate:'2026-12-15',crmRegistrationId:'crm-registration',status:'approved',updatedAt:'2026-12-08T12:00:00Z'};
 assert.deepEqual(parseApproval(input),input);
 for(const patch of [{status:'confirmed'},{updatedAt:'2026-12-08'},{crmRegistrationId:''},{confirmationCode:'1'}]) assert.throws(()=>parseApproval({...input,...patch}));
 assert.equal(escapeTicketHtml('<img src="x">'),'&lt;img src=&quot;x&quot;&gt;');
});
