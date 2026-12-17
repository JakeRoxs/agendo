import type { TodoViewScope } from "./todoModel";

/** Host-neutral selections. A group or board is never represented by a todo ID. */
export type WorkspaceView =
  | { kind: "todo"; todoId: string }
  | { kind: "group"; groupName: string }
  | { kind: "board"; scope: TodoViewScope }
  | { kind: "digest"; scope: TodoViewScope };