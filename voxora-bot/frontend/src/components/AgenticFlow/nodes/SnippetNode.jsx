import React from 'react';
import BaseActionNode from './BaseActionNode';
import { List } from 'lucide-react';

export default function SnippetNodeComponent({ id, data }) {
  return (
    <BaseActionNode
      id={id}
      data={data}
      icon={List}
      title="New Snippet Node"
      colorClass="border-emerald-400"
      borderClass="border-emerald-200"
      bgClass="bg-emerald-50/50"
      textClass="text-emerald-700"
      showSkipLogic={true}
    />
  );
}
