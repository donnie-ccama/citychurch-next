'use client';

import { useEffect, useRef, useState } from 'react';
import { createTabsController } from '@ui-sdk/core/tabs';
import {
  AlertDialog,
  AlertDialogBackdrop,
  AlertDialogClose,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@ui-sdk/react/alert-dialog';
import { Button } from '@ui-sdk/react/button';
import { Tabs, TabsList, TabsPanel, TabsTab } from '@ui-sdk/react/tabs';
import {
  Toast,
  ToastDescription,
  ToastRegion,
  ToastTitle,
  createToaster,
} from '@ui-sdk/react/toast';
import { readError } from '@/lib/form-error';
import { SessionEndedNotice, isSessionEnded } from '../session-ended-notice';
import '../admin-crud.css';
import './proof-of-life-admin.css';

interface Submission {
  id: string;
  photo_url: string;
  description: string | null;
  status: string;
  created_at: string;
}

type FilterTab = 'all' | 'pending' | 'approved';

const TABS: { value: FilterTab; label: string; empty: string }[] = [
  { value: 'all', label: 'All', empty: 'No submissions yet.' },
  { value: 'pending', label: 'Pending', empty: 'No pending submissions.' },
  { value: 'approved', label: 'Approved', empty: 'No approved photos yet.' },
];

const LOAD_ERROR = 'We could not load the photos. Try again.';
const APPROVE_ERROR = 'We could not approve the photo. Try again.';
const DELETE_ERROR = 'We could not delete the photo. Try again.';
const SELECTED_TAB = 'tab';

function inTab(submission: Submission, tab: FilterTab) {
  return tab === 'all' || submission.status === tab;
}

function buttonKey(tab: FilterTab, action: 'approve' | 'delete', id: string) {
  return `${tab}:${action}:${id}`;
}

function photoName(submission: Submission) {
  if (submission.description) return submission.description;
  const date = new Date(submission.created_at).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
  return `Photo from ${date}`;
}

export default function AdminProofOfLife() {
  const [toaster] = useState(() => createToaster());
  const [tabs] = useState(() => createTabsController<FilterTab>());
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [loading, setLoading] = useState(true);
  const [sessionEnded, setSessionEnded] = useState(false);
  const buttons = useRef(new Map<string, HTMLButtonElement>());
  const focusAfter = useRef<string | null>(null);

  useEffect(() => {
    const fetchSubmissions = async () => {
      try {
        const res = await fetch('/api/proof-of-life/list');
        if (isSessionEnded(res)) {
          setSessionEnded(true);
          return;
        }
        if (!res.ok) {
          toaster.error(await readError(res, LOAD_ERROR));
          return;
        }
        const data = await res.json();
        setSubmissions(data.submissions || []);
      } catch {
        toaster.error(LOAD_ERROR);
      } finally {
        setLoading(false);
      }
    };
    fetchSubmissions();
  }, [toaster]);

  useEffect(() => () => void toaster.dismiss(), [toaster]);

  useEffect(() => {
    const target = focusAfter.current;
    if (target === null) return;
    focusAfter.current = null;
    if (target === SELECTED_TAB) tabs.focus();
    else buttons.current.get(target)?.focus();
  }, [submissions, tabs]);

  const buttonRef = (key: string) => (el: HTMLButtonElement | null) => {
    if (el) buttons.current.set(key, el);
    else buttons.current.delete(key);
  };

  const approvePhoto = async (submission: Submission) => {
    try {
      const res = await fetch('/api/proof-of-life/approve-by-id', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: submission.id }),
      });
      if (isSessionEnded(res)) {
        setSessionEnded(true);
        return;
      }
      if (!res.ok) {
        toaster.error(await readError(res, APPROVE_ERROR));
        return;
      }
      const tab = tabs.getValue() ?? 'all';
      if (tab === 'pending') {
        const shown = submissions.filter((s) => inTab(s, tab));
        const index = shown.findIndex((s) => s.id === submission.id);
        const next = shown[index + 1] ?? shown[index - 1];
        focusAfter.current = next ? buttonKey(tab, 'approve', next.id) : SELECTED_TAB;
      } else {
        focusAfter.current = buttonKey(tab, 'delete', submission.id);
      }
      setSessionEnded(false);
      setSubmissions((prev) =>
        prev.map((s) => (s.id === submission.id ? { ...s, status: 'approved' } : s))
      );
      toaster.success('Photo approved.');
    } catch {
      toaster.error(APPROVE_ERROR);
    }
  };

  const deletePhoto = async (submission: Submission) => {
    try {
      const res = await fetch('/api/proof-of-life/remove', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: submission.id }),
      });
      if (isSessionEnded(res)) {
        setSessionEnded(true);
        return;
      }
      if (!res.ok) {
        toaster.error(await readError(res, DELETE_ERROR));
        return;
      }
      const tab = tabs.getValue() ?? 'all';
      const shown = submissions.filter((s) => inTab(s, tab));
      const index = shown.findIndex((s) => s.id === submission.id);
      const next = shown[index + 1] ?? shown[index - 1];
      focusAfter.current = next ? buttonKey(tab, 'delete', next.id) : SELECTED_TAB;
      setSessionEnded(false);
      setSubmissions((prev) => prev.filter((s) => s.id !== submission.id));
      toaster.success('Photo deleted.');
    } catch {
      toaster.error(DELETE_ERROR);
    }
  };

  return (
    <div className="admin-crud pol-admin">
      {sessionEnded && <SessionEndedNotice path="/admin/proof-of-life" />}
      {loading ? (
        <>
          <div className="admin-crud-header">
            <h1>Proof of Life</h1>
          </div>
          <p className="admin-crud-empty">Loading submissions...</p>
        </>
      ) : (
        <Tabs className="filter-tabs" defaultValue="all" controller={tabs}>
          <div className="admin-crud-header">
            <h1>Proof of Life</h1>
            <TabsList aria-label="Status" className="pol-admin-tabs">
              {TABS.map((tab) => (
                <TabsTab key={tab.value} value={tab.value}>
                  {tab.label} ({submissions.filter((s) => inTab(s, tab.value)).length})
                </TabsTab>
              ))}
            </TabsList>
          </div>

          {TABS.map((tab) => {
            const shown = submissions.filter((s) => inTab(s, tab.value));
            return (
              <TabsPanel key={tab.value} value={tab.value}>
                {shown.length === 0 ? (
                  <p className="admin-crud-card admin-crud-empty">{tab.empty}</p>
                ) : (
                  <ul className="pol-admin-grid">
                    {shown.map((s) => (
                      <li key={s.id} className="admin-crud-card pol-admin-card">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={s.photo_url} alt={s.description || 'Submission'} />
                        <div className="pol-admin-body">
                          <span
                            className="admin-crud-badge pol-admin-status"
                            data-on={s.status === 'approved' || undefined}
                          >
                            {s.status}
                          </span>
                          {s.description && <p className="pol-admin-caption">{s.description}</p>}
                          <p className="pol-admin-date">
                            {new Date(s.created_at).toLocaleDateString('en-US', {
                              month: 'short',
                              day: 'numeric',
                              year: 'numeric',
                              hour: 'numeric',
                              minute: '2-digit',
                            })}
                          </p>
                          <div className="admin-crud-row-actions">
                            {s.status === 'pending' && (
                              <Button
                                ref={buttonRef(buttonKey(tab.value, 'approve', s.id))}
                                data-variant="solid"
                                aria-label={`Approve ${photoName(s)}`}
                                pendingAnnouncement="Approving photo"
                                onClick={() => approvePhoto(s)}
                              >
                                Approve
                              </Button>
                            )}
                            <DeletePhotoButton
                              submission={s}
                              onDelete={deletePhoto}
                              triggerRef={buttonRef(buttonKey(tab.value, 'delete', s.id))}
                            />
                          </div>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </TabsPanel>
            );
          })}
        </Tabs>
      )}

      <ToastRegion toaster={toaster}>
        {() => (
          <Toast>
            <div data-slot="stack">
              <ToastTitle />
              <ToastDescription />
            </div>
          </Toast>
        )}
      </ToastRegion>
    </div>
  );
}

function DeletePhotoButton({
  submission,
  onDelete,
  triggerRef,
}: {
  submission: Submission;
  onDelete: (submission: Submission) => Promise<void>;
  triggerRef: (el: HTMLButtonElement | null) => void;
}) {
  const name = photoName(submission);
  return (
    <AlertDialog pendingAnnouncement="Deleting photo">
      <AlertDialogTrigger ref={triggerRef} data-variant="destructive" aria-label={`Delete ${name}`}>
        Delete
      </AlertDialogTrigger>
      <AlertDialogBackdrop />
      <AlertDialogContent className="admin-crud-dialog">
        <div data-slot="stack">
          <AlertDialogTitle>Delete “{name}”?</AlertDialogTitle>
          <AlertDialogDescription>
            This deletes the photo from the website. You cannot undo this.
          </AlertDialogDescription>
        </div>
        <div data-slot="row">
          <AlertDialogClose>Keep photo</AlertDialogClose>
          <AlertDialogClose
            data-variant="destructive"
            value="confirm"
            data-agent-confirm={`Deletes the proof-of-life photo “${name}”`}
            action={() => onDelete(submission)}
          >
            Delete forever
          </AlertDialogClose>
        </div>
      </AlertDialogContent>
    </AlertDialog>
  );
}
