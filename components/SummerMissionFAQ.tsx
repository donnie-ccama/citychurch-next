'use client';

import {
  Accordion,
  AccordionHeader,
  AccordionItem,
  AccordionPanel,
  AccordionTrigger,
} from '@ui-sdk/react/accordion';

interface FAQItem {
  question: string;
  answer: string;
}

interface SummerMissionFAQProps {
  items: FAQItem[];
}

export default function SummerMissionFAQ({ items }: SummerMissionFAQProps) {
  return (
    <Accordion
      aria-label="Common questions"
      className="faq-accordion"
      defaultValue={["question-1"]}
    >
      {items.map((item, idx) => (
        <AccordionItem key={item.question} value={`question-${idx + 1}`}>
          <AccordionHeader>
            <AccordionTrigger>
              <span>{item.question}</span>
              <span aria-hidden="true" data-slot="faq-icon" />
            </AccordionTrigger>
          </AccordionHeader>
          <AccordionPanel>
            <div data-slot="accordion-body">{item.answer}</div>
          </AccordionPanel>
        </AccordionItem>
      ))}
    </Accordion>
  );
}
