'use client';

import { useState } from 'react';
import { Tabs, TabsList, TabsPanel, TabsTab } from '@ui-sdk/react/tabs';
import { BlogPost } from '@/lib/types';
import BlogCard from './BlogCard';

interface BlogClientProps {
  posts: BlogPost[];
}

type Category = 'All' | 'Outreach' | 'Documentary' | 'Leadership' | 'Community';

const categories: Category[] = ['All', 'Outreach', 'Documentary', 'Leadership', 'Community'];

export default function BlogClient({ posts }: BlogClientProps) {
  const [activeCategory, setActiveCategory] = useState<Category>('All');

  const postsIn = (category: Category) =>
    category === 'All' ? posts : posts.filter((post) => post.category === category);

  return (
    <Tabs
      className="filter-tabs"
      value={activeCategory}
      onValueChange={(value) => setActiveCategory(value as Category)}
    >
      <TabsList aria-label="Blog category" className="filter-tabs-list reveal">
        {categories.map((category) => (
          <TabsTab key={category} value={category}>
            {category}
          </TabsTab>
        ))}
      </TabsList>

      <div className="reveal">
        {categories.map((category) => {
          const filteredPosts = postsIn(category);
          return (
            <TabsPanel key={category} value={category}>
              {filteredPosts.length > 0 ? (
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(min(300px, 100%), 1fr))',
                    gap: '1.5rem',
                  }}
                >
                  {filteredPosts.map((post) => (
                    <BlogCard key={post.id} {...post} />
                  ))}
                </div>
              ) : (
                <div style={{ textAlign: 'center', padding: '3rem 1.5rem' }}>
                  <p style={{ color: 'var(--text-muted)', fontSize: '1rem' }}>
                    No articles in the {category} category yet.
                  </p>
                </div>
              )}
            </TabsPanel>
          );
        })}
      </div>
    </Tabs>
  );
}
