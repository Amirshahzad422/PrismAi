import { useState, useEffect, createContext, useContext, ReactNode } from 'react';

interface Message {
  role: string;
  content: string;
  image?: string;
  imageData?: string; // Base64 image data for vision models
  file?: {
    name: string;
    type: string;
    size: number;
  };
}

interface Conversation {
  id: string;
  title: string;
  messages: Message[];
  createdAt: Date;
  updatedAt: Date;
}

interface ChatHistoryContextType {
  conversations: Conversation[];
  currentConversationId: string | null;
  currentConversation: Conversation | null;
  createNewConversation: () => string;
  switchConversation: (id: string) => void;
  updateCurrentConversation: (messages: Message[]) => void;
  deleteConversation: (id: string) => void;
  clearAllConversations: () => void;
  getConversationTitle: (messages: Message[]) => string;
}

const ChatHistoryContext = createContext<ChatHistoryContextType | undefined>(undefined);

const STORAGE_KEY = 'prismai_conversations_v1';

export const ChatHistoryProvider = ({ children }: { children: ReactNode }) => {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [currentConversationId, setCurrentConversationId] = useState<string | null>(null);

  // Load conversations from localStorage on mount
  useEffect(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) {
        const parsedConversations = JSON.parse(stored).map((conv: any) => ({
          ...conv,
          createdAt: new Date(conv.createdAt),
          updatedAt: new Date(conv.updatedAt)
        }));
        setConversations(parsedConversations);
        
        // Set the most recent conversation as current if none is selected
        if (parsedConversations.length > 0) {
          setCurrentConversationId(parsedConversations[0].id);
        }
      }
    } catch (error) {
      console.error('Failed to load conversations:', error);
    }
  }, []);

  // Save conversations to localStorage whenever they change
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(conversations));
    } catch (error) {
      console.error('Failed to save conversations:', error);
    }
  }, [conversations]);

  const generateId = () => {
    return Date.now().toString() + Math.random().toString(36).substr(2, 9);
  };

  const getConversationTitle = (messages: Message[]): string => {
    const firstUserMessage = messages.find(msg => msg.role === 'user');
    if (!firstUserMessage) return 'New Conversation';
    
    const title = firstUserMessage.content.trim();
    return title.length > 50 ? title.substring(0, 50) + '...' : title;
  };

  const createNewConversation = (): string => {
    const id = generateId();
    const newConversation: Conversation = {
      id,
      title: 'New Conversation',
      messages: [],
      createdAt: new Date(),
      updatedAt: new Date()
    };

    setConversations(prev => [newConversation, ...prev]);
    setCurrentConversationId(id);
    return id;
  };

  const switchConversation = (id: string) => {
    setCurrentConversationId(id);
  };

  const updateCurrentConversation = (messages: Message[]) => {
    if (!currentConversationId) return;

    setConversations(prev => 
      prev.map(conv => 
        conv.id === currentConversationId 
          ? {
              ...conv,
              messages,
              title: messages.length > 0 ? getConversationTitle(messages) : conv.title,
              updatedAt: new Date()
            }
          : conv
      )
    );
  };

  const deleteConversation = (id: string) => {
    setConversations(prev => prev.filter(conv => conv.id !== id));
    
    if (currentConversationId === id) {
      const remaining = conversations.filter(conv => conv.id !== id);
      setCurrentConversationId(remaining.length > 0 ? remaining[0].id : null);
    }
  };

  const clearAllConversations = () => {
    setConversations([]);
    setCurrentConversationId(null);
    localStorage.removeItem(STORAGE_KEY);
  };

  const currentConversation = conversations.find(conv => conv.id === currentConversationId) || null;

  const value: ChatHistoryContextType = {
    conversations,
    currentConversationId,
    currentConversation,
    createNewConversation,
    switchConversation,
    updateCurrentConversation,
    deleteConversation,
    clearAllConversations,
    getConversationTitle
  };

  return (
    <ChatHistoryContext.Provider value={value}>
      {children}
    </ChatHistoryContext.Provider>
  );
};

export const useChatHistory = () => {
  const context = useContext(ChatHistoryContext);
  if (context === undefined) {
    throw new Error('useChatHistory must be used within a ChatHistoryProvider');
  }
  return context;
};
