import React from 'react';
import { Upload } from 'lucide-react';
import { handleImageUpload } from '../constants';

export default function ImageBlock({ data, onChange }) {
  return (
    <div className="p-4 space-y-3">
      <div className="flex items-center gap-4 text-xs font-bold text-slate-600 mb-2">
        <label className="flex items-center gap-1.5">
          <input
            type="checkbox"
            checked={data.sourceType === 'upload'}
            onChange={() => onChange({ ...data, sourceType: 'upload' })}
            className="accent-[#714B67]"
          />{' '}
          Image Upload
        </label>
        <label className="flex items-center gap-1.5">
          <input
            type="checkbox"
            checked={data.sourceType === 'url'}
            onChange={() => onChange({ ...data, sourceType: 'url' })}
            className="accent-[#714B67]"
          />{' '}
          URL
        </label>
      </div>
      {data.sourceType === 'upload' ? (
        <div className="border-2 border-dashed border-slate-300 rounded-xl p-6 text-center hover:border-[#714B67] transition-colors bg-slate-50 relative">
          <input
            type="file"
            accept="image/*"
            className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
            onChange={e => handleImageUpload(e, base64 => onChange({ ...data, base64 }))}
          />
          {data.base64 ? (
            <img src={data.base64} alt="Preview" className="h-20 mx-auto object-contain rounded" />
          ) : (
            <>
              <Upload className="mx-auto text-slate-400 mb-2" size={24} />
              <p className="text-xs font-bold text-slate-500">Upload your image here</p>
              <p className="text-[10px] text-slate-400 mt-1">Max File Size: 1MB</p>
            </>
          )}
        </div>
      ) : (
        <input
          className="w-full text-sm border border-gray-200 rounded-lg px-3 py-2 outline-none focus:border-[#714B67]"
          placeholder="https://..."
          value={data.url || ''}
          onChange={e => onChange({ ...data, url: e.target.value })}
        />
      )}
    </div>
  );
}
