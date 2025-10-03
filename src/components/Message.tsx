import { SiOpenai } from "react-icons/si";
import { HiUser } from "react-icons/hi";
import { TbCursorText } from "react-icons/tb";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

const Message = (props: any) => {
  const { message } = props;
  const { role, content: text } = message;

  const isUser = role === "user";

  return (
    <div className={`py-6 ${isUser ? "bg-white" : "bg-gray-50"}`}>
      <div className="max-w-4xl mx-auto px-4">
        <div className="flex gap-4 md:gap-6">
          {/* Avatar */}
          <div className="flex-shrink-0">
            <div className={`w-8 h-8 rounded-full flex items-center justify-center ${
              isUser ? "bg-gray-800" : "bg-green-600"
            }`}>
              {isUser ? (
                <HiUser className="h-5 w-5 text-white" />
              ) : (
                <SiOpenai className="h-5 w-5 text-white" />
              )}
            </div>
          </div>
          
          {/* Message Content */}
          <div className="flex-1 space-y-2 overflow-hidden">
            <div className="font-semibold text-gray-800">
              {isUser ? "You" : "PrismAI"}
            </div>
            <div className="text-gray-800 leading-7">
              {!isUser && text === null ? (
                <TbCursorText className="h-6 w-6 animate-pulse text-gray-400" />
              ) : isUser ? (
                <div className="whitespace-pre-wrap break-words">{text}</div>
              ) : (
                <div className="prose prose-sm max-w-none prose-headings:font-semibold prose-headings:text-gray-900 prose-p:text-gray-800 prose-p:leading-7 prose-pre:bg-gray-900 prose-pre:text-gray-100 prose-code:text-gray-800 prose-code:bg-gray-100 prose-code:px-1 prose-code:py-0.5 prose-code:rounded prose-code:before:content-[''] prose-code:after:content-[''] prose-strong:text-gray-900 prose-ul:text-gray-800 prose-ol:text-gray-800 prose-li:text-gray-800">
                  <ReactMarkdown remarkPlugins={[remarkGfm]}>
                    {text}
                  </ReactMarkdown>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Message;
