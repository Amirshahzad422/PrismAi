import React, { useState } from "react";
import {
  AiOutlineMessage,
  AiOutlinePlus,
} from "react-icons/ai";
import { BiLinkExternal } from "react-icons/bi";
import { FiMessageSquare } from "react-icons/fi";
import { MdDelete } from "react-icons/md";
import { useChatHistory } from "@/hooks/useChatHistory";
import SearchBar from "./SearchBar";

const Sidebar = () => {
  const {
    conversations,
    currentConversationId,
    createNewConversation,
    switchConversation,
    deleteConversation,
    clearAllConversations
  } = useChatHistory();

  const [hoveredConversation, setHoveredConversation] = useState<string | null>(null);
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [showSearchResults, setShowSearchResults] = useState(false);

  const handleSearchResults = (results: any[]) => {
    setSearchResults(results);
    setShowSearchResults(results.length > 0);
  };

  const handleSearchResultClick = (result: any) => {
    switchConversation(result.conversationId);
    setShowSearchResults(false);
  };

  return (
    <div className="flex h-full w-full max-w-[260px] items-start bg-gray-900 border-r border-gray-700 overflow-hidden">
      <nav className="flex h-full w-full flex-col p-4 space-y-4 min-w-0">
        {/* Header Section */}
        <div className="space-y-3">
          <button
            onClick={createNewConversation}
            className="flex w-full py-3 px-4 items-center gap-3 rounded-lg hover:bg-gray-800 transition-all duration-200 text-white cursor-pointer text-sm font-medium border border-gray-600 hover:border-gray-500 shadow-sm"
          >
            <AiOutlinePlus className="h-5 w-5 flex-shrink-0" />
            <span className="truncate">New chat</span>
          </button>

          {/* Search Bar */}
          <div className="relative w-full">
            <SearchBar onSearchResults={handleSearchResults} />
          </div>
        </div>

        {/* Search Results */}
        {showSearchResults && (
          <div className="bg-gray-800 rounded-lg p-3 space-y-2 w-full">
            <div className="text-xs font-medium text-gray-400 uppercase tracking-wide">
              Search Results ({searchResults.length})
            </div>
            <div className="max-h-60 overflow-y-auto space-y-1">
              {searchResults.map((result, index) => (
                <button
                  key={`${result.conversationId}-${result.messageIndex}-${index}`}
                  onClick={() => handleSearchResultClick(result)}
                  className="w-full text-left p-3 hover:bg-gray-700 rounded-md transition-colors duration-150 group"
                >
                  <div className="text-sm text-white font-medium truncate group-hover:text-gray-100">
                    {result.conversationTitle}
                  </div>
                  <div className="text-xs text-gray-400 mt-1 line-clamp-2 group-hover:text-gray-300">
                    {result.snippet}
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Conversations Section */}
        <div className="flex-1 overflow-y-auto w-full">
          <div className="space-y-1 w-full">
            {conversations.map((conversation) => (
              <div
                key={conversation.id}
                className="group relative w-full"
                onMouseEnter={() => setHoveredConversation(conversation.id)}
                onMouseLeave={() => setHoveredConversation(null)}
              >
                <button
                  onClick={() => switchConversation(conversation.id)}
                  className={`flex w-full py-3 px-3 items-center gap-3 rounded-lg transition-all duration-150 text-left group min-w-0 ${
                    currentConversationId === conversation.id 
                      ? 'bg-blue-600 text-white shadow-sm' 
                      : 'text-gray-300 hover:bg-gray-800 hover:text-white'
                  }`}
                >
                  <FiMessageSquare className="h-4 w-4 flex-shrink-0" />
                  <div className="flex-1 min-w-0 overflow-hidden">
                    <div className="truncate text-sm font-medium">
                      {conversation.title}
                    </div>
                  </div>
                </button>
                
                {/* Delete button */}
                {hoveredConversation === conversation.id && (
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      deleteConversation(conversation.id);
                    }}
                    className="absolute right-2 top-1/2 transform -translate-y-1/2 p-1.5 rounded-md hover:bg-red-600 text-gray-400 hover:text-white transition-all duration-150 opacity-0 group-hover:opacity-100 flex-shrink-0"
                    title="Delete conversation"
                  >
                    <MdDelete className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            ))}
            
            {conversations.length === 0 && (
              <div className="flex py-8 px-3 items-center justify-center text-gray-500 text-sm w-full">
                <div className="text-center">
                  <FiMessageSquare className="h-8 w-8 mx-auto mb-2 opacity-50" />
                  <p>No conversations yet</p>
                  <p className="text-xs mt-1 opacity-75">Start a new chat to get going</p>
                </div>
              </div>
            )}
          </div>
        </div>
        {/* Footer Section */}
        <div className="border-t border-gray-700 pt-4 space-y-2 w-full">
          <button
            onClick={clearAllConversations}
            className="flex w-full py-2.5 px-3 items-center gap-3 rounded-lg hover:bg-gray-800 transition-all duration-150 text-gray-300 hover:text-white text-sm font-medium min-w-0"
          >
            <AiOutlineMessage className="h-4 w-4 flex-shrink-0" />
            <span className="truncate">Clear conversations</span>
          </button>
          <a
            href="https://help.openai.com/en/collections/3742473-chatgpt"
            target="_blank"
            rel="noopener noreferrer"
            className="flex w-full py-2.5 px-3 items-center gap-3 rounded-lg hover:bg-gray-800 transition-all duration-150 text-gray-300 hover:text-white text-sm font-medium min-w-0"
          >
            <BiLinkExternal className="h-4 w-4 flex-shrink-0" />
            <span className="truncate">Get help</span>
          </a>
        </div>
      </nav>
    </div>
  );
};

export default Sidebar;
