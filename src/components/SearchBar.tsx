import React, { useState, useEffect } from 'react';
import { HiSearch, HiX } from 'react-icons/hi';
import { useChatHistory } from '@/hooks/useChatHistory';

interface SearchBarProps {
  onSearchResults: (results: any[]) => void;
}

const SearchBar: React.FC<SearchBarProps> = ({ onSearchResults }) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [isSearching, setIsSearching] = useState(false);
  const { conversations } = useChatHistory();

  useEffect(() => {
    if (searchQuery.trim() === '') {
      onSearchResults([]);
      return;
    }

    setIsSearching(true);
    const searchResults: any[] = [];

    conversations.forEach(conversation => {
      conversation.messages.forEach((message, messageIndex) => {
        if (message.content.toLowerCase().includes(searchQuery.toLowerCase())) {
          searchResults.push({
            conversationId: conversation.id,
            conversationTitle: conversation.title,
            messageIndex,
            message,
            snippet: getSnippet(message.content, searchQuery)
          });
        }
      });
    });

    onSearchResults(searchResults);
    setIsSearching(false);
  }, [searchQuery, conversations, onSearchResults]);

  const getSnippet = (content: string, query: string): string => {
    const index = content.toLowerCase().indexOf(query.toLowerCase());
    if (index === -1) return content.substring(0, 100) + '...';
    
    const start = Math.max(0, index - 50);
    const end = Math.min(content.length, index + query.length + 50);
    
    return (start > 0 ? '...' : '') + 
           content.substring(start, end) + 
           (end < content.length ? '...' : '');
  };

  const clearSearch = () => {
    setSearchQuery('');
    onSearchResults([]);
  };

  return (
    <div className="relative">
      <div className="relative">
        <HiSearch className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400 dark:text-gray-500" />
        <input
          type="text"
          placeholder="Search conversations..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="w-full pl-10 pr-10 py-2 border border-gray-200 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white placeholder-gray-500 dark:placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
        />
        {searchQuery && (
          <button
            onClick={clearSearch}
            className="absolute right-3 top-1/2 transform -translate-y-1/2 p-1 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-full transition-colors"
          >
            <HiX className="h-3 w-3 text-gray-400 dark:text-gray-500" />
          </button>
        )}
      </div>
      {isSearching && (
        <div className="absolute top-full left-0 right-0 mt-1 p-2 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-600 rounded-lg shadow-lg">
          <div className="text-sm text-gray-500 dark:text-gray-400">Searching...</div>
        </div>
      )}
    </div>
  );
};

export default SearchBar;
