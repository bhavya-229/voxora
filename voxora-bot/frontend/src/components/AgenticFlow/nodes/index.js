import StartNodeComponent from './StartNode';
import PromptNodeComponent from './PromptNode';
import ApiNodeComponent from './ApiNode';
import LogicNodeComponent from './LogicNode';
import RedirectNodeComponent from './RedirectNode';
import MilestoneNodeComponent from './MilestoneNode';
import SnippetNodeComponent from './SnippetNode';
import CommentNodeComponent from './CommentNode';

export const nodeTypes = {
  startNode: StartNodeComponent,
  promptNode: PromptNodeComponent,
  apiNode: ApiNodeComponent,
  logicNode: LogicNodeComponent,
  redirectNode: RedirectNodeComponent,
  milestoneNode: MilestoneNodeComponent,
  snippetNode: SnippetNodeComponent,
  commentNode: CommentNodeComponent,
};
