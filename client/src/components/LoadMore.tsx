import './LoadMore.css';

interface LoadMoreProps {
    hasMore: boolean;
    loading: boolean;
    onClick: () => void;
}

export const LoadMore = ({ hasMore, loading, onClick }: LoadMoreProps) =>
    hasMore && (
        <div className="load-more">
            <button type="button" className="btn btn--secondary" onClick={onClick} disabled={loading}>
                {loading ? 'Loading...' : 'Load more'}
            </button>
        </div>
    );
