'use client';

import Link from 'next/link';
import {
  Collapsible,
  CollapsiblePanel,
  CollapsibleTrigger,
} from '@ui-sdk/react/collapsible';
import { SUNDAY_TIMES } from '@/lib/service-times';

// Sunday times come from lib/service-times.ts. The Wednesday and volunteer
// times are not exported there, so they stay here.
const schedule = [
  {
    heading: 'Sunday',
    items: [
      { label: 'Breakfast', time: SUNDAY_TIMES.breakfast },
      { label: 'Worship (EN)', time: SUNDAY_TIMES.worshipEnglish },
      { label: 'Worship (ES)', time: SUNDAY_TIMES.worshipSpanish },
    ],
  },
  {
    heading: 'Wednesday',
    items: [
      { label: 'Family Night Dinner', time: '5:30 PM' },
      { label: 'Groups', time: '6:15 PM' },
    ],
  },
  {
    heading: 'Volunteer Hours',
    items: [{ label: 'Mon–Thu', time: '9:00 AM to 5:00 PM' }],
  },
];

export default function ServiceTimesCard() {
  return (
    <Collapsible className="service-times">
      <CollapsibleTrigger className="service-times-trigger">
        <svg
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
          style={{ flexShrink: 0 }}
        >
          <circle cx="12" cy="12" r="10" />
          <polyline points="12 6 12 12 16 14" />
        </svg>
        Service Times
        <svg
          className="service-times-chevron"
          width="12"
          height="12"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <polyline points="6 9 12 15 18 9" />
        </svg>
      </CollapsibleTrigger>

      <CollapsiblePanel className="service-times-panel">
        <div className="service-times-body">
          {schedule.map((section, i) => (
            <div key={section.heading}>
              {i > 0 && <hr className="service-times-rule service-times-rule-spaced" />}
              <h4 className="service-times-heading">{section.heading}</h4>
              <ul className="service-times-list">
                {section.items.map((item) => (
                  <li key={item.label}>
                    <span className="service-times-label">{item.label}</span>
                    <span className="service-times-time">{item.time}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}

          <hr className="service-times-rule" />
          <Link href="/visit" className="service-times-link">
            Plan Your Visit &rarr;
          </Link>
        </div>
      </CollapsiblePanel>
    </Collapsible>
  );
}
