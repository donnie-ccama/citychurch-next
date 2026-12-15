import { initBotId } from 'botid/client/core';

initBotId({
  protect: [
    '/api/contact',
    '/api/visitors',
    '/api/register',
    '/api/subscribe',
    '/api/proof-of-life',
    '/api/blog-share',
    '/api/donate/checkout',
    '/api/christmas/reservations',
    '/api/discipleship/request',
    '/api/decision',
  ].map((path) => ({ path, method: 'POST' })),
});
