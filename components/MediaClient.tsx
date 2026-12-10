'use client';

import { useState } from 'react';
import { Tabs, TabsList, TabsPanel, TabsTab } from '@ui-sdk/react/tabs';
import { MediaItem } from '@/lib/types';
import VideoEmbed from './VideoEmbed';

type MediaTab = 'photo' | 'training_video' | 'podcast';

interface MediaClientProps {
  mediaItems: MediaItem[];
}

export default function MediaClient({ mediaItems }: MediaClientProps) {
  const [activeTab, setActiveTab] = useState<MediaTab>('photo');

  const byType = (type: MediaTab) => mediaItems.filter((item) => item.media_type === type);

  const tabs = [
    { id: 'photo' as const, label: 'Photos' },
    { id: 'training_video' as const, label: 'Training Videos' },
    { id: 'podcast' as const, label: 'Podcasts' },
  ];

  return (
    <Tabs
      className="filter-tabs"
      value={activeTab}
      onValueChange={(value) => setActiveTab(value as MediaTab)}
    >
      <TabsList aria-label="Media type" className="filter-tabs-list reveal">
        {tabs.map((tab) => (
          <TabsTab key={tab.id} value={tab.id}>
            {tab.label}
          </TabsTab>
        ))}
      </TabsList>

      <div className="reveal">
        <TabsPanel value="photo">
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
                gap: '2rem',
              }}
            >
              {byType("photo").map((item) => (
                <div
                  key={item.id}
                  style={{
                    borderRadius: '12px',
                    overflow: 'hidden',
                    backgroundColor: 'var(--bg-card)',
                    border: '1px solid var(--border-color)',
                  }}
                >
                  <div
                    style={{
                      aspectRatio: '1/1',
                      backgroundColor: 'var(--bg-muted)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <span style={{ color: 'var(--text-muted)', fontSize: '0.8125rem' }}>Photo Placeholder</span>
                  </div>
                  <div style={{ padding: '1.5rem' }}>
                    <h3
                      style={{
                        fontWeight: 600,
                        fontSize: '1rem',
                        letterSpacing: '-0.01em',
                        marginBottom: '0.5rem',
                      }}
                    >
                      {item.title}
                    </h3>
                    <p style={{ color: 'var(--text-secondary)', fontSize: '0.875rem', lineHeight: 1.6 }}>
                      {item.description}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          {byType('photo').length === 0 && (
            <div style={{ textAlign: 'center', padding: '3rem 1.5rem' }}>
              <p style={{ color: 'var(--text-muted)', fontSize: '1rem' }}>
                No items available in this category yet.
              </p>
            </div>
          )}
        </TabsPanel>
        <TabsPanel value="training_video">
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(min(400px, 100%), 1fr))',
                gap: '2rem',
              }}
            >
              {byType("training_video").map((item) => (
                <div key={item.id}>
                  <VideoEmbed url={item.url} title={item.title} />
                  <h3
                    style={{
                      fontWeight: 600,
                      fontSize: '1rem',
                      letterSpacing: '-0.01em',
                      marginBottom: '0.5rem',
                      marginTop: '1rem',
                    }}
                  >
                    {item.title}
                  </h3>
                  <p style={{ color: 'var(--text-secondary)', fontSize: '0.875rem', lineHeight: 1.6 }}>
                    {item.description}
                  </p>
                </div>
              ))}
            </div>
          {byType('training_video').length === 0 && (
            <div style={{ textAlign: 'center', padding: '3rem 1.5rem' }}>
              <p style={{ color: 'var(--text-muted)', fontSize: '1rem' }}>
                No items available in this category yet.
              </p>
            </div>
          )}
        </TabsPanel>
        <TabsPanel value="podcast">
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(min(400px, 100%), 1fr))',
                gap: '2rem',
              }}
            >
              {byType("podcast").map((item) => (
                <div
                  key={item.id}
                  style={{
                    backgroundColor: 'var(--bg-card)',
                    border: '1px solid var(--border-color)',
                    borderRadius: '12px',
                    padding: '2rem',
                  }}
                >
                  <h3
                    style={{
                      fontWeight: 600,
                      fontSize: '1rem',
                      letterSpacing: '-0.01em',
                      marginBottom: '1rem',
                    }}
                  >
                    {item.title}
                  </h3>
                  <p style={{ color: 'var(--text-secondary)', fontSize: '0.875rem', lineHeight: 1.6, marginBottom: '1.5rem' }}>
                    {item.description}
                  </p>
                  <div
                    style={{
                      height: '100px',
                      backgroundColor: 'var(--bg-muted)',
                      borderRadius: '8px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <span style={{ color: 'var(--text-muted)', fontSize: '0.8125rem' }}>Podcast Player Placeholder</span>
                  </div>
                </div>
              ))}
            </div>
          {byType('podcast').length === 0 && (
            <div style={{ textAlign: 'center', padding: '3rem 1.5rem' }}>
              <p style={{ color: 'var(--text-muted)', fontSize: '1rem' }}>
                No items available in this category yet.
              </p>
            </div>
          )}
        </TabsPanel>
      </div>
    </Tabs>
  );
}
