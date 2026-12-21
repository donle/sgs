import {
  CharacterTriggerSkillTrigger,
  isFriendly,
  triggerInvoke,
} from 'core/ai/skills/characters/common/character_helpers';
import type { Player } from 'core/player/player';
import type { Room } from 'core/room/room';
import type { TriggerSkill } from 'core/skills/skill';

export class FaEnSkillTrigger extends CharacterTriggerSkillTrigger {
  protected decide(room: Room, ai: Player, skill: TriggerSkill, onEvent?: any) {
    const targetId = (onEvent as { toId?: string } | undefined)?.toId;
    return !targetId || targetId === ai.Id || isFriendly(room, ai, targetId) ? triggerInvoke(ai, skill) : undefined;
  }
}
