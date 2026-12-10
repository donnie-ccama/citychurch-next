'use client';

import { useEffect, useState } from 'react';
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
import type { FileRejection } from '@ui-sdk/react/file-input';
import {
  Toast,
  ToastDescription,
  ToastRegion,
  ToastTitle,
  createToaster,
} from '@ui-sdk/react/toast';
import { BlogPost } from '@/lib/types';
import { readError } from '@/lib/form-error';
import { SessionEndedNotice, isSessionEnded } from '../session-ended-notice';
import BlogPostForm, { type BlogPostPayload } from './blog-post-form';
import './blog-admin.css';

const SAVE_ERROR = 'We could not save the post. Try again.';
const DELETE_ERROR = 'We could not delete the post. Try again.';
const UPLOAD_ERROR = 'We could not upload the image. Try again.';
const IMAGE_TYPE_ERROR = 'Use a JPEG, PNG, WebP or GIF image.';

export default function BlogAdminPage() {
  const [toaster] = useState(() => createToaster());
  const [posts, setPosts] = useState<BlogPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [sessionEnded, setSessionEnded] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [editingPost, setEditingPost] = useState<BlogPost | null>(null);

  useEffect(() => {
    const fetchPosts = async () => {
      try {
        const res = await fetch('/api/admin/blog');
        if (isSessionEnded(res)) setSessionEnded(true);
        if (res.ok) setPosts(await res.json());
      } finally {
        setLoading(false);
      }
    };
    fetchPosts();
  }, []);

  useEffect(() => () => void toaster.dismiss(), [toaster]);

  const closeForm = () => {
    setEditingPost(null);
    setShowForm(false);
  };

  const handleEdit = (post: BlogPost) => {
    setEditingPost(post);
    setShowForm(true);
  };

  const uploadImage = async (file: File): Promise<string | null> => {
    const body = new FormData();
    body.append('file', file);
    try {
      const res = await fetch('/api/admin/upload', { method: 'POST', body });
      if (isSessionEnded(res)) {
        setSessionEnded(true);
        return null;
      }
      if (!res.ok) {
        toaster.error(await readError(res, UPLOAD_ERROR));
        return null;
      }
      const data = await res.json();
      return data.url;
    } catch {
      toaster.error(UPLOAD_ERROR);
      return null;
    }
  };

  const rejectImage = (rejected: FileRejection[]) => {
    if (rejected.length) toaster.error(IMAGE_TYPE_ERROR);
  };

  const savePost = async (payload: BlogPostPayload) => {
    const editing = editingPost;
    try {
      const res = await fetch('/api/admin/blog', {
        method: editing ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(editing ? { id: editing.id, ...payload } : payload),
      });
      if (isSessionEnded(res)) {
        setSessionEnded(true);
        return;
      }
      if (!res.ok) {
        toaster.error(await readError(res, SAVE_ERROR));
        return;
      }
      const saved: BlogPost = await res.json();
      setPosts((prev) =>
        editing ? prev.map((p) => (p.id === saved.id ? saved : p)) : [saved, ...prev]
      );
      toaster.success(editing ? 'Post updated.' : 'Post saved.');
      closeForm();
    } catch {
      toaster.error(SAVE_ERROR);
    }
  };

  const deletePost = async (post: BlogPost) => {
    try {
      const res = await fetch('/api/admin/blog', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: post.id }),
      });
      if (isSessionEnded(res)) {
        setSessionEnded(true);
        return;
      }
      if (!res.ok) {
        toaster.error(await readError(res, DELETE_ERROR));
        return;
      }
      setPosts((prev) => prev.filter((p) => p.id !== post.id));
      toaster.success('Post deleted.');
    } catch {
      toaster.error(DELETE_ERROR);
    }
  };

  return (
    <div className="blog-admin">
      {sessionEnded && <SessionEndedNotice path="/admin/blog" />}
      {loading ? (
        <p className="blog-admin-empty">Loading blog posts...</p>
      ) : (
        <>
          <div className="blog-admin-header">
            <h1>Blog Posts</h1>
            <Button
              data-variant="solid"
              onClick={() => (showForm ? closeForm() : setShowForm(true))}
            >
              {showForm ? 'Close form' : '+ New Post'}
            </Button>
          </div>

          {showForm && (
            <BlogPostForm
              key={editingPost?.id ?? 'new'}
              post={editingPost}
              onSave={savePost}
              onCancel={closeForm}
              uploadImage={uploadImage}
              onRejectImage={rejectImage}
            />
          )}

          <div className="blog-admin-card blog-admin-table-wrap">
            <table className="blog-admin-table">
              <thead>
                <tr>
                  <th>Title</th>
                  <th>Category</th>
                  <th>Status</th>
                  <th>Date</th>
                  <th className="blog-admin-center">Actions</th>
                </tr>
              </thead>
              <tbody>
                {posts.map((post) => (
                  <tr key={post.id}>
                    <td className="blog-admin-title">{post.title}</td>
                    <td className="blog-admin-muted">{post.category}</td>
                    <td>
                      <span
                        className="blog-admin-status"
                        data-published={post.published || undefined}
                      >
                        {post.published ? 'Published' : 'Draft'}
                      </span>
                    </td>
                    <td className="blog-admin-muted blog-admin-small">
                      {new Date(post.created_at).toLocaleDateString()}
                    </td>
                    <td>
                      <div className="blog-admin-row-actions">
                        <Button
                          aria-label={`Edit ${post.title}`}
                          onClick={() => handleEdit(post)}
                        >
                          Edit
                        </Button>
                        <DeletePostButton post={post} onDelete={deletePost} />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {posts.length === 0 && (
            <p className="blog-admin-empty">No blog posts yet. Create your first one.</p>
          )}
        </>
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

function DeletePostButton({
  post,
  onDelete,
}: {
  post: BlogPost;
  onDelete: (post: BlogPost) => Promise<void>;
}) {
  return (
    <AlertDialog pendingAnnouncement="Deleting post">
      <AlertDialogTrigger
        data-variant="destructive"
        aria-label={`Delete ${post.title}`}
      >
        Delete
      </AlertDialogTrigger>
      <AlertDialogBackdrop />
      <AlertDialogContent className="blog-admin-dialog">
        <div data-slot="stack">
          <AlertDialogTitle>Delete “{post.title}”?</AlertDialogTitle>
          <AlertDialogDescription>
            This deletes the post from the website. You cannot undo this.
          </AlertDialogDescription>
        </div>
        <div data-slot="row">
          <AlertDialogClose>Keep post</AlertDialogClose>
          <AlertDialogClose
            data-variant="destructive"
            value="confirm"
            data-agent-confirm={`Deletes the blog post “${post.title}”`}
            action={() => onDelete(post)}
          >
            Delete forever
          </AlertDialogClose>
        </div>
      </AlertDialogContent>
    </AlertDialog>
  );
}
