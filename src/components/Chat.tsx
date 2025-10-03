import { useEffect, useRef, useState } from "react";
import { RxHamburgerMenu } from "react-icons/rx";
import useAnalytics from "@/hooks/useAnalytics";
import useAutoResizeTextArea from "@/hooks/useAutoResizeTextArea";
import Message from "./Message";
import { DEFAULT_OPENAI_MODEL } from "@/shared/Constants";
import { HiOutlinePlus } from "react-icons/hi";
import ModelSelector from "@/components/ModelSelector";
import { OpenAIModel } from "@/types/Model";
import { HiOutlineArrowUp, HiOutlinePencil, HiOutlinePhotograph, HiOutlinePresentationChartLine, HiOutlineUser } from "react-icons/hi";

const LOCAL_STORAGE_KEY = "chat_conversation_history_v1";

interface ChatProps {
  toggleComponentVisibility: () => void;
}

const Chat = ({ toggleComponentVisibility }: ChatProps) => {
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [showEmptyChat, setShowEmptyChat] = useState(true);
  const [conversation, setConversation] = useState<any[]>([]);
  const [message, setMessage] = useState("");
  const [selectedModel, setSelectedModel] = useState<OpenAIModel>(DEFAULT_OPENAI_MODEL);
  const { trackEvent } = useAnalytics();
  const textAreaRef = useAutoResizeTextArea();
  const bottomOfChatRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (textAreaRef.current) {
      textAreaRef.current.style.height = "24px";
      textAreaRef.current.style.height = `${textAreaRef.current.scrollHeight}px`;
    }
  }, [message, textAreaRef]);

  useEffect(() => {
    if (bottomOfChatRef.current) {
      bottomOfChatRef.current.scrollIntoView({ behavior: "smooth" });
    }
  }, [conversation]);

  // Load conversation history from localStorage
  useEffect(() => {
    try {
      const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) {
          setConversation(parsed);
          setShowEmptyChat(false);
        }
      }
    } catch (_) {
      // ignore malformed storage
    }
  }, []);

  // Persist conversation changes
  useEffect(() => {
    try {
      if (conversation.length > 0) {
        localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(conversation));
      }
    } catch (_) {
      // ignore storage write errors
    }
  }, [conversation]);

  const sendMessage = async (e: any) => {
    e.preventDefault();
    setErrorMessage("");

    if (message.length < 1) {
      setErrorMessage("Please enter a message.");
      return;
    }

    trackEvent("send.message", { message: message });
    setIsLoading(true);

    // Add user message to conversation
    const userMessage = { 
      role: "user", 
      content: message
    };
    const updatedConversation = [...conversation, userMessage];
    setConversation(updatedConversation);
    setMessage("");
    setShowEmptyChat(false);

    try {
      const response = await fetch('/api/openai', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          messages: updatedConversation,
          model: selectedModel,
        }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || "Failed to get response from OpenAI");
      }

      const data = await response.json();
      const assistantMessage = { role: "assistant", content: data.message };
      setConversation([...updatedConversation, assistantMessage]);

      setIsLoading(false);
    } catch (error) {
      console.error("Error:", error);
      setErrorMessage(error instanceof Error ? error.message : "An error occurred. Please try again.");
      setIsLoading(false);
    }
  };

  const clearConversation = () => {
    setConversation([]);
    setShowEmptyChat(true);
    setErrorMessage("");
    localStorage.removeItem(LOCAL_STORAGE_KEY);
  };

  const handleModelChange = (model: OpenAIModel) => {
    setSelectedModel(model);
    setErrorMessage("");
  };

  const handleChipClick = (chipLabel: string) => {
    setMessage(chipLabel);
    if (textAreaRef.current) {
      textAreaRef.current.focus();
    }
  };

  const canSend = message.length > 0;

  return (
    <div className="flex flex-col h-full bg-white">
      {/* Header */}
      <div className="sticky top-0 z-20 flex items-center justify-between px-4 py-3 border-b border-gray-200 bg-white/95 backdrop-blur supports-[backdrop-filter]:bg-white/80">
        <div className="flex items-center gap-3">
          <button
            onClick={toggleComponentVisibility}
            className="md:hidden p-2 hover:bg-gray-100 rounded-lg transition-colors duration-200"
          >
            <RxHamburgerMenu className="h-5 w-5 text-gray-700" />
          </button>
          <div className="flex items-center gap-2">
            <img src="/logo.png" alt="PrismAI Logo" className="w-8 h-8 rounded-lg object-contain" />
            <h1 className="text-xl font-semibold text-gray-900">PrismAI</h1>
          </div>
        </div>
        <div className="flex items-center gap-3">
          {!showEmptyChat && (
            <button 
              onClick={clearConversation}
              className="hidden md:inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border border-gray-200 text-gray-700 text-sm hover:bg-gray-50 transition-colors"
            >
              <HiOutlinePlus className="h-4 w-4" />
              New Chat
            </button>
          )}
        </div>
      </div>

      {/* Empty hero state - CENTERED */}
      {showEmptyChat ? (
        <div className="flex-1 flex flex-col justify-center items-center">
          {/* Model Selector */}
          <div className="mb-6 flex justify-center">
            <ModelSelector selectedModel={selectedModel} onModelChange={handleModelChange} />
          </div>

          <div className="mb-8 text-center">
            <h2 className="text-3xl md:text-4xl text-gray-900 mb-2 font-normal">What can I help with?</h2>
          </div>
          
          {/* Input Form - Properly Centered */}
          <div className="w-full max-w-3xl mx-auto mb-8 px-4">
            <form onSubmit={sendMessage} className="relative">
              <div className="flex items-end bg-gray-50 border border-gray-200 rounded-3xl px-4 py-3 shadow-sm focus-within:ring-1 focus-within:ring-gray-300 focus-within:border-gray-300 transition-all duration-200">
                <textarea
                  ref={textAreaRef}
                  value={message}
                  onChange={(e) => {
                    setMessage(e.target.value);
                    setErrorMessage("");
                  }}
                  placeholder={selectedModel.type === "image" ? "Describe the image you want to generate..." : "Message PrismAI"}
                  className="flex-1 bg-transparent text-gray-900 placeholder-gray-500 px-2 py-2 resize-none max-h-40 text-base border-none outline-none leading-6"
                  rows={1}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      sendMessage(e);
                    }
                  }}
                />
                <button
                  type="submit"
                  disabled={isLoading || !canSend}
                  className="ml-2 p-2 rounded-full bg-gray-900 text-white hover:bg-gray-800 disabled:bg-gray-300 disabled:text-gray-400 transition-colors"
                  aria-label="Send message"
                >
                  <HiOutlineArrowUp className="h-4 w-4" />
                </button>
              </div>
            </form>
          </div>

          {/* Suggestion chips */}
          <div className="flex flex-wrap items-center justify-center gap-2 max-w-3xl mx-auto px-4">
            {[
              { label: "Make a plan", icon: HiOutlinePencil, color: "text-blue-500" },
              { label: "Create image", icon: HiOutlinePhotograph, color: "text-purple-500" },
              { label: "Analyze data", icon: HiOutlinePresentationChartLine, color: "text-green-500" },
              { label: "Help me write", icon: HiOutlineUser, color: "text-orange-500" },
            ].map((chip) => (
              <button 
                key={chip.label} 
                onClick={() => handleChipClick(chip.label)}
                className="px-4 py-2 rounded-full border border-gray-200 bg-white text-gray-700 text-sm hover:bg-gray-50 inline-flex items-center gap-2 transition-colors"
              >
                <chip.icon className={`h-4 w-4 ${chip.color}`} />
                {chip.label}
              </button>
            ))}
          </div>

          {errorMessage && (
            <div className="mt-4 max-w-3xl mx-auto px-4">
              <div className="text-red-600 text-sm bg-red-50 border border-red-200 rounded-lg p-3">
                {errorMessage}
              </div>
            </div>
          )}
        </div>
      ) : (
        <>
          {/* Chat Messages - CENTERED */}
          <div className="flex-1 overflow-y-auto">
            <div className="w-full">
              {conversation.map((message, index) => (
                <Message key={index} message={message} />
              ))}
              {isLoading && (
                <div className="py-6 bg-gray-50">
                  <div className="max-w-3xl mx-auto px-4">
                    <div className="flex gap-4 md:gap-6">
                      <div className="flex-shrink-0">
                        <div className="w-8 h-8 rounded-full flex items-center justify-center bg-green-600">
                          <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                        </div>
                      </div>
                      <div className="flex-1">
                        <div className="font-semibold text-gray-800 mb-2">PrismAI</div>
                        <span className="text-gray-500 text-sm">
                          {selectedModel.type === "image" ? "Generating image..." : "Thinking..."}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
            <div ref={bottomOfChatRef} />
          </div>

          {/* Input Area (active chat) - CENTERED */}
          <div className="border-t border-gray-200 bg-white">
            <div className="max-w-3xl mx-auto px-4 py-4">
              <form onSubmit={sendMessage} className="relative">
                <div className="flex items-end bg-gray-50 border border-gray-200 rounded-3xl px-4 py-3 shadow-sm focus-within:ring-1 focus-within:ring-gray-300 focus-within:border-gray-300 transition-all duration-200">
                  <textarea
                    ref={textAreaRef}
                    value={message}
                    onChange={(e) => {
                      setMessage(e.target.value);
                      setErrorMessage("");
                    }}
                    placeholder={selectedModel.type === "image" ? "Describe the image you want to generate..." : "Message PrismAI"}
                    className="flex-1 bg-transparent text-gray-900 placeholder-gray-500 px-2 py-2 resize-none max-h-40 text-base border-none outline-none leading-6"
                    rows={1}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && !e.shiftKey) {
                        e.preventDefault();
                        sendMessage(e);
                      }
                    }}
                  />
                  <button
                    type="submit"
                    disabled={isLoading || !canSend}
                    className="ml-2 p-2 rounded-full bg-gray-900 text-white hover:bg-gray-800 disabled:bg-gray-300 disabled:text-gray-400 transition-colors"
                    aria-label="Send message"
                  >
                    <HiOutlineArrowUp className="h-4 w-4" />
                  </button>
                </div>
              </form>

              {errorMessage && (
                <div className="mt-3 text-red-600 text-sm text-center bg-red-50 border border-red-200 rounded-lg p-2">
                  {errorMessage}
                </div>
              )}

              <div className="mt-2 text-xs text-gray-500 text-center">
                PrismAI can make mistakes. Check important info.
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
};

export default Chat;
