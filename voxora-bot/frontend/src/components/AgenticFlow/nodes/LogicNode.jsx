import React from 'react';
import BaseActionNode from './BaseActionNode';
import { Zap } from 'lucide-react';

export default function LogicNodeComponent({ id, data }) {
  return (
    <BaseActionNode
      id={id}
      data={data}
      icon={Zap}
      title="New Condition Node"
      colorClass="border-fuchsia-400"
      borderClass="border-fuchsia-200"
      bgClass="bg-fuchsia-50/50"
      textClass="text-fuchsia-700"
    />
  );
}
