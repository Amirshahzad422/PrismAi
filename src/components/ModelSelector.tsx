import { useState, useRef, useEffect } from 'react';
import { HiChevronDown, HiCheck } from 'react-icons/hi';
import { OpenAIModel } from '@/types/Model';
import { AVAILABLE_MODELS } from '@/shared/Constants';

interface ModelSelectorProps {
  selectedModel: OpenAIModel;
  onModelChange: (model: OpenAIModel) => void;
  hasImage?: boolean; // New prop to indicate if there's an image attached
}

const ModelSelector = ({ selectedModel, onModelChange, hasImage }: ModelSelectorProps) => {
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  return (
    <div className="relative" ref={dropdownRef}>
      <button
        onClick={() => setIsOpen(!isOpen)}
        className={`flex items-center gap-1 sm:gap-2 px-2 sm:px-3 py-1.5 sm:py-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors text-xs sm:text-sm font-medium touch-manipulation ${
          selectedModel.type === 'image' 
            ? 'text-purple-700 dark:text-purple-300 bg-purple-50 dark:bg-purple-900/20 border border-purple-200 dark:border-purple-800' 
            : selectedModel.type === 'vision' && hasImage
            ? 'text-green-700 dark:text-green-300 bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800'
            : 'text-gray-700 dark:text-gray-200'
        }`}
      >
        <span className="hidden sm:inline">{selectedModel.name}</span>
        <span className="sm:hidden">{selectedModel.name.split(' ')[0]}</span>
        {selectedModel.type === 'image' && (
          <span className="text-xs bg-purple-100 dark:bg-purple-900/30 text-purple-600 dark:text-purple-300 px-1.5 sm:px-2 py-0.5 rounded-full">
            <span className="hidden sm:inline">IMAGE</span>
            <span className="sm:hidden">IMG</span>
          </span>
        )}
        {selectedModel.type === 'vision' && hasImage && (
          <span className="text-xs bg-green-100 dark:bg-green-900/30 text-green-600 dark:text-green-300 px-1.5 sm:px-2 py-0.5 rounded-full">
            <span className="hidden sm:inline">VISION</span>
            <span className="sm:hidden">VIS</span>
          </span>
        )}
        <HiChevronDown className={`h-3 w-3 sm:h-4 sm:w-4 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
      </button>

      {isOpen && (
        <div className="absolute top-full mt-2 right-0 w-56 sm:w-64 bg-white dark:bg-gray-800 rounded-xl shadow-lg border border-gray-200 dark:border-gray-600 py-2 z-50">
          <div className="px-3 py-2 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase">
            Select Model
          </div>
          {AVAILABLE_MODELS.filter(model => model.available).map((model) => (
            <button
              key={model.id}
              onClick={() => {
                onModelChange(model);
                setIsOpen(false);
              }}
              className="w-full px-3 py-2.5 text-left hover:bg-gray-50 dark:hover:bg-gray-700 flex items-center justify-between group transition-colors touch-manipulation"
            >
              <div className="flex flex-col">
                <span className="text-sm font-medium text-gray-900 dark:text-white">{model.name}</span>
                {model.type && (
                  <span className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                    {model.type === 'image' ? 'Image Generation' : model.type === 'vision' ? 'Vision & Chat' : 'Chat'}
                  </span>
                )}
              </div>
              {selectedModel.id === model.id && (
                <HiCheck className="h-5 w-5 text-blue-600 dark:text-blue-400" />
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

export default ModelSelector;
