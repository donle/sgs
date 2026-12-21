import {
  CharacterTriggerSkillTrigger,
  isEnemy,
  triggerInvoke,
} from 'core/ai/skills/characters/common/character_helpers';
import type { Player } from 'core/player/player';
import type { Room } from 'core/room/room';
import type { TriggerSkill } from 'core/skills/skill';

export class QianXunSkillTrigger extends CharacterTriggerSkillTrigger {
  protected decide(room: Room, ai: Player, skill: TriggerSkill, onEvent?: any) {
    const sourceId = (onEvent as { fromId?: string } | undefined)?.fromId;
    return sourceId && isEnemy(room, ai, sourceId) ? triggerInvoke(ai, skill) : undefined;
  }
}
