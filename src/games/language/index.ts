import type { GameDef } from '../types'
import { oddWordOut } from './OddWordOut'
import { opposites } from './Opposites'
import { rhymeTime } from './RhymeTime'
import { spellingBee } from './SpellingBee'
import { synonymMatch } from './SynonymMatch'
import { wordChain } from './WordChain'

export const languageGames: GameDef[] = [oddWordOut, synonymMatch, opposites, rhymeTime, wordChain, spellingBee]
