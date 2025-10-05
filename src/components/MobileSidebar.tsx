import React from "react";
import { IoMdClose } from "react-icons/io";
import Sidebar from "./Sidebar";

const MobileSiderbar = (props: any) => {
  const { toggleComponentVisibility } = props;

  return (
    <div className="fixed inset-0 z-50 md:hidden">
      {/* Backdrop */}
      <div 
        className="fixed inset-0 bg-black bg-opacity-50"
        onClick={toggleComponentVisibility}
      />
      
      {/* Sidebar Panel */}
      <div className="fixed inset-y-0 left-0 flex w-full max-w-xs flex-col bg-gray-900 shadow-xl">
        {/* Close Button */}
        <div className="absolute top-0 right-0 -mr-12 pt-2">
          <button
            type="button"
            className="ml-1 flex h-10 w-10 items-center justify-center rounded-full bg-gray-600 text-white hover:bg-gray-700 focus:outline-none focus:ring-2 focus:ring-white touch-manipulation"
            onClick={toggleComponentVisibility}
          >
            <span className="sr-only">Close sidebar</span>
            <IoMdClose className="h-6 w-6" />
          </button>
        </div>
        
        {/* Sidebar Content */}
        <div className="flex-1 overflow-hidden">
          <Sidebar />
        </div>
      </div>
    </div>
  );
};

export default MobileSiderbar;
