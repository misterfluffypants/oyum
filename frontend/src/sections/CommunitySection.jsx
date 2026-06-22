import { useState, useEffect, useCallback } from 'react';
import { supabase } from '../supabaseClient';

const ADMIN_EMAIL = 'misterpusistyestany@gmail.com';
const LIMIT       = 30;
const SKELETONS   = Array.from({ length: 6 }, (_, i) => i);

function shuffle(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export default function CommunitySection({ session, preloadedImages }) {
    const [items,   setItems]   = useState([]);
    const [loading, setLoading] = useState(true);

    const isAdmin = session?.user?.email === ADMIN_EMAIL;

    useEffect(() => {
        // Array: data ready from parent — use it
        if (Array.isArray(preloadedImages)) {
            setItems(shuffle([...preloadedImages]));
            setLoading(false);
            return;
        }
        // null: parent is loading — stay in skeleton state, wait
        if (preloadedImages === null) return;

        // undefined: no preloading configured — fetch own data
        let cancelled = false;
        supabase
            .from('generations')
            .select('id, image_data, prompt, created_at')
            .eq('is_private', false)
            .order('created_at', { ascending: false })
            .limit(LIMIT)
            .then(({ data }) => {
                if (!cancelled) {
                    setItems(shuffle(data ?? []));
                    setLoading(false);
                }
            });
        return () => { cancelled = true; };
    }, [preloadedImages]);

    const handleHide = useCallback((id) => {
        let snapshot;
        setItems((prev) => {
            snapshot = prev;
            return prev.filter((x) => x.id !== id);
        });
        supabase
            .from('generations')
            .update({ is_private: true })
            .eq('id', id)
            .then(({ error }) => {
                if (error && snapshot) setItems(snapshot);
            });
    }, []);

    return (
        <section className="community-section">
            <div className="community-section__heading">
                <h2>Community Gallery</h2>
            </div>

            <div className="community-grid">
                {loading
                    ? SKELETONS.map((i) => (
                        <div key={i} className="community-card is-skeleton" />
                    ))
                    : items.length === 0
                        ? (
                            <p className="community-section__empty">
                                No public patterns yet
                            </p>
                        )
                        : items.map((item) => (
                            <div key={item.id} className="community-card">
                                <img src={item.image_data} alt={item.prompt} />
                                {isAdmin && (
                                    <button
                                        className="community-card__hide-btn"
                                        onClick={() => handleHide(item.id)}
                                        aria-label="Hide from gallery"
                                    >
                                        ×
                                    </button>
                                )}
                            </div>
                        ))
                }
            </div>
        </section>
    );
}
