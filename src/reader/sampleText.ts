/**
 * Sample page prose for sources without an attached PDF. The Haraway text
 * reproduces the Reader mock (#3a) verbatim for "The god trick" page;
 * highlights auto-anchor by substring match against these paragraphs.
 */

export interface ReaderSection {
  title: string
  page: number
  paras: string[]
}

export interface ReaderContent {
  runningHeader: string
  startPage: number
  pageCount: number
  sections: ReaderSection[]
}

const haraway: ReaderContent = {
  runningHeader: 'Feminist Studies · Vol. 14 No. 3',
  startPage: 575,
  pageCount: 25,
  sections: [
    {
      title: 'Introduction',
      page: 575,
      paras: [
        'Academic and activist feminist inquiry has repeatedly tried to come to terms with the question of what we might mean by the curious and inescapable term "objectivity." We have used a lot of toxic ink and trees processed into paper decrying what they have meant and how it hurts us; yet what survives every critique is a no-nonsense commitment to faithful accounts of a real world, one that can be partially shared.',
        'The argument that follows refuses the choice between radical constructivism and empiricist realism. Both are answers to the wrong question, and both leave the knower conveniently out of the account.',
      ],
    },
    {
      title: 'The persistence of vision',
      page: 580,
      paras: [
        'Vision in this account is never the disembodied gaze the textbooks promise. Every eye — optical, photographic, satellite-borne — is an instrument with a history, funded and aimed from somewhere in particular. We need the power of modern critical theories of how meanings and bodies get made, not in order to deny meanings and bodies, but to build meanings and bodies that have a chance for life.',
        'The eyes have been used to signify a perverse capacity to distance the knowing subject from everybody and everything in the interests of unfettered power. But infinite vision is an illusion, a god trick. What survives instead is this: objectivity is about particular and specific embodiment, and not about the false vision promising transcendence of all limits and responsibility.',
      ],
    },
    {
      title: 'The god trick',
      page: 581,
      paras: [
        'Vision in this account is never the disembodied gaze the textbooks promise. Every eye — optical, photographic, satellite-borne — is an instrument with a history, funded and aimed from somewhere in particular. To insist on the embodiment of vision is not to abandon objectivity but to relocate it, to make the observer answerable for what her seeing produces. Feminist objectivity means quite simply situated knowledges.',
        'The alternative she names directly: the god trick of seeing everything from nowhere — the fantasy of a view that belongs to no body and therefore owes no account of itself. Against it she sets a modest, locatable practice of seeing, one that gains rather than loses authority by declaring its position.',
        'What follows for method is considerable. If only partial perspective can be held accountable, then the instrument section of any study must begin with the room, the funding, and the hands — not the lens specifications. The apparatus does not merely transmit the object; it participates in constituting what there is to be seen. Vision is always a question of the power to see.',
        'Later readers have taken the point in different directions — toward the laboratory bench, toward the clinic, toward the archive of mechanical images — but the demand is constant: an account of vision is an account of responsibility.',
      ],
    },
    {
      title: 'Partial perspective',
      page: 583,
      paras: [
        'The moral is simple: only partial perspective promises objective vision. This is an objectivity that privileges contestation, deconstruction, passionate construction, webbed connections, and hope for transformation of systems of knowledge and ways of seeing.',
        'The knowing self is partial in all its guises, never finished, whole, simply there and original; it is always constructed and stitched together imperfectly, and therefore able to join with another, to see together without claiming to be another.',
      ],
    },
    {
      title: 'Objects as actors',
      page: 588,
      paras: [
        'Situated knowledges are about communities, not about isolated individuals. The only way to find a larger vision is to be somewhere in particular. Rational knowledge does not pretend to disengagement; it is power-sensitive conversation. Optics is a politics of positioning.',
        'Situated knowledges require that the object of knowledge must be pictured as an actor and agent, not as a screen or a ground or a resource. Location is about vulnerability; location resists the politics of closure, finality, or simplification.',
      ],
    },
  ],
}

export const sampleReaderContent: Record<string, ReaderContent> = {
  'src-haraway': haraway,
}
