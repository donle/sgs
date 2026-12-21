import {
  CharacterTriggerSkillTrigger,
  pickJudgeReplacementCard,
  skillUseFromCards,
} from 'core/ai/skills/characters/common/character_helpers';
import type { Player } from 'core/player/player';
import type { Room } from 'core/room/room';
import type { TriggerSkill } from 'core/skills/skill';

export class GuiDaoSkillTrigger extends CharacterTriggerSkillTrigger {
  protected decide(room: Room, ai: Player, skill: TriggerSkill, onEvent?: any) {
    const cardId = pickJudgeReplacementCard(room, ai, skill, onEvent);
    if (cardId === undefined) {
      return undefined;
    }
    return skillUseFromCards(ai, skill, [cardId]);
  }
}
