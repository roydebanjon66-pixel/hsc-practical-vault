/**
 * ============================================================================
 * SAMPLE VIVA BOSS BATTLE QUESTIONS (PLACEHOLDERS — REPLACE & VERIFY)
 * ============================================================================
 * Roy: These sample questions are placeholders so the Viva Boss Battle works
 * out of the box. Please verify and replace them before publishing to buyers.
 */
window.VIVA_BOSS_DATA = {
  _notice: 'SAMPLE PLACEHOLDER QUESTIONS — REPLACE & VERIFY BEFORE RELEASE',

  'exp-01-titration': {
    bossName: 'TITRATION TITAN',
    questions: [
      {
        q: '[SAMPLE] Which indicator is used when titrating Oxalic Acid against NaOH?',
        options: ['Methyl Orange', 'Phenolphthalein', 'Litmus', 'Starch'],
        answer: 1,
        explanation: 'Oxalic acid is a weak acid and NaOH is a strong base, so Phenolphthalein works best at pH 8.2–10.'
      },
      {
        q: '[SAMPLE] What is the color at the titration endpoint with Phenolphthalein?',
        options: ['Deep Blue', 'Brick Red', 'Faint Persistent Pink', 'Colorless'],
        answer: 2,
        explanation: 'A faint pink color that persists for ~30 seconds marks the neutralization endpoint.'
      },
      {
        q: '[SAMPLE] Why is Oxalic Acid considered a primary standard substance?',
        options: ['It is volatile', 'It is pure, stable, and non-hygroscopic', 'It absorbs CO2 rapidly', 'It is a strong acid'],
        answer: 1,
        explanation: 'Primary standards have known high purity and do not change mass in air.'
      },
      {
        q: '[SAMPLE] How many moles of NaOH neutralize 1 mole of H2C2O4?',
        options: ['1 mole', '2 moles', '3 moles', '4 moles'],
        answer: 1,
        explanation: 'Oxalic acid is dibasic (2 replaceable H+ ions), requiring 2 moles of NaOH.'
      },
      {
        q: '[SAMPLE] Which meniscus should be read for a clear colorless NaOH solution in a burette?',
        options: ['Upper meniscus', 'Lower meniscus', 'Middle curve', 'No meniscus'],
        answer: 1,
        explanation: 'Colorless/transparent liquids are always read at eye-level from the lower meniscus.'
      }
    ]
  },

  'exp-01-salt-analysis': {
    bossName: 'RADICAL REX',
    questions: [
      {
        q: '[SAMPLE] Which flame color suggests the presence of Cu2+ ions?',
        options: ['Lilac', 'Bluish-Green', 'Brick Red', 'Crimson'],
        answer: 1,
        explanation: 'Copper salts impart a distinct bluish-green color to a non-luminous Bunsen flame.'
      },
      {
        q: '[SAMPLE] What precipitate forms when Cu2+ reacts with K4[Fe(CN)6]?',
        options: ['White', 'Canary Yellow', 'Chocolate-Brown', 'Black'],
        answer: 2,
        explanation: 'Cu2[Fe(CN)6] forms as a characteristic chocolate-brown precipitate.'
      },
      {
        q: '[SAMPLE] BaCl2 forms a white precipitate insoluble in conc. HCl with which radical?',
        options: ['CO3(2-)', 'SO4(2-)', 'NO3(-)', 'Cl(-)'],
        answer: 1,
        explanation: 'BaSO4 is insoluble in concentrated HCl, confirming sulfate ions.'
      },
      {
        q: '[SAMPLE] Adding excess NH4OH to a Cu2+ solution produces what color?',
        options: ['Deep Royal Blue', 'Light Pink', 'Milky White', 'Apple Green'],
        answer: 0,
        explanation: 'The tetraamminecopper(II) complex [Cu(NH3)4]2+ is deep royal blue.'
      },
      {
        q: '[SAMPLE] Why is concentrated HCl used to clean the platinum wire before a flame test?',
        options: ['To cool it down', 'To convert impurities into volatile chlorides', 'To oxidize the metal', 'To color the flame'],
        answer: 1,
        explanation: 'Metal chlorides vaporize easily, clearing residue from previous tests.'
      }
    ]
  },

  'exp-01-meter-bridge': {
    bossName: 'OHM OVERLORD',
    questions: [
      {
        q: '[SAMPLE] A Meter Bridge operates on the principle of which circuit?',
        options: ['Kirchhoff Loop Only', 'Balanced Wheatstone Bridge', 'Potentiometer', 'RC Oscillator'],
        answer: 1,
        explanation: 'At null deflection, P/Q = R/X matches the balanced Wheatstone bridge condition.'
      },
      {
        q: '[SAMPLE] Why is the wire made of Manganin or Constantan?',
        options: ['Very low resistance', 'Low temperature coefficient of resistance', 'High magnetic flux', 'Low melting point'],
        answer: 1,
        explanation: 'Their resistance changes very little with temperature during current flow.'
      },
      {
        q: '[SAMPLE] What is the total length of the uniform wire on a standard Meter Bridge?',
        options: ['50 cm', '100 cm', '200 cm', '1000 cm'],
        answer: 1,
        explanation: 'A Meter Bridge uses a 1-meter (100 cm) uniform resistance wire.'
      },
      {
        q: '[SAMPLE] Which instrument measures the wire radius for specific resistance?',
        options: ['Slide Calipers', 'Screw Gauge', 'Spherometer', 'Ammeter'],
        answer: 1,
        explanation: 'A screw gauge (micrometer) measures thin wire diameters accurately to 0.01 mm.'
      },
      {
        q: '[SAMPLE] Why should the jockey not be dragged forcefully along the wire?',
        options: ['It breaks the cell', 'It scrapes the wire and alters cross-sectional area', 'It reverses current', 'It heats the galvanometer'],
        answer: 1,
        explanation: 'Scraping changes wire uniformity (cross-sectional area), introducing error.'
      }
    ]
  },

  'exp-01-convex-lens': {
    bossName: 'OPTIC PHANTOM',
    questions: [
      {
        q: '[SAMPLE] A convex lens is thickest at which part?',
        options: ['Edges', 'Center', 'Uniform throughout', 'Top rim'],
        answer: 1,
        explanation: 'Converging (convex) lenses bulge outward and are thicker at the center.'
      },
      {
        q: '[SAMPLE] What is the lens formula relating u, v, and focal length f?',
        options: ['1/f = 1/v + 1/u', '1/f = 1/v - 1/u', 'f = u + v', '1/f = u * v'],
        answer: 1,
        explanation: 'By Cartesian sign convention, 1/f = 1/v - 1/u.'
      },
      {
        q: '[SAMPLE] Parallax error is removed when the image and needle:',
        options: ['Blur together', 'Move together with zero relative shift as eye moves', 'Have different heights', 'Disappear'],
        answer: 1,
        explanation: 'Zero relative shift on lateral eye movement proves both lie in the exact same plane.'
      },
      {
        q: '[SAMPLE] Where is a real, inverted image of the exact same size formed?',
        options: ['At F', 'At 2F', 'At infinity', 'Between O and F'],
        answer: 1,
        explanation: 'An object placed at 2F forms a real, inverted, same-size image at 2F on the other side.'
      },
      {
        q: '[SAMPLE] What is the SI unit of optical power of a lens?',
        options: ['Watt', 'Diopter', 'Candela', 'Lux'],
        answer: 1,
        explanation: 'Power P = 1 / f(meters), measured in Diopters (D).'
      }
    ]
  },

  'exp-01-mitosis': {
    bossName: 'CHROMO KING',
    questions: [
      {
        q: '[SAMPLE] Why is onion root tip ideal for observing mitosis?',
        options: ['Contains chlorophyll', 'Has actively dividing meristematic cells', 'Cells lack nuclei', 'Large vacuoles only'],
        answer: 1,
        explanation: 'Root apical meristem undergoes rapid mitotic division.'
      },
      {
        q: '[SAMPLE] In which phase do chromosomes line up at the equatorial plate?',
        options: ['Prophase', 'Metaphase', 'Anaphase', 'Telophase'],
        answer: 1,
        explanation: 'Metaphase alignment ensures equal separation to daughter cells.'
      },
      {
        q: '[SAMPLE] Sister chromatids separate toward opposite poles during:',
        options: ['Interphase', 'Prophase', 'Anaphase', 'Telophase'],
        answer: 2,
        explanation: 'Centromeres split in Anaphase and chromatids move to opposite poles.'
      },
      {
        q: '[SAMPLE] Which stain is commonly used to color chromosomes in root-tip squashes?',
        options: ['Iodine', 'Acetocarmine', 'Benedict solution', 'Safranin'],
        answer: 1,
        explanation: 'Acetocarmine binds to chromatin/chromosomes for clear contrast.'
      },
      {
        q: '[SAMPLE] Plant cell cytokinesis occurs via formation of a:',
        options: ['Cleavage furrow', 'Cell plate', 'Spindle ring', 'Casparian strip'],
        answer: 1,
        explanation: 'Rigid plant cell walls divide by building a central cell plate.'
      }
    ]
  },

  'exp-01-dicot-stem': {
    bossName: 'XYLEM WARDEN',
    questions: [
      {
        q: '[SAMPLE] How are vascular bundles arranged in a typical dicot stem?',
        options: ['Scattered randomly', 'Arranged in a ring', 'Single central strand', 'Only in epidermis'],
        answer: 1,
        explanation: 'Dicot stems show conjoint, collateral, open vascular bundles in a neat ring.'
      },
      {
        q: '[SAMPLE] What does "open" vascular bundle mean?',
        options: ['Lacks xylem', 'Cambium is present between xylem and phloem', 'No bundle sheath', 'Hollow pith'],
        answer: 1,
        explanation: 'Presence of intrafascicular cambium allows secondary growth.'
      },
      {
        q: '[SAMPLE] In a dicot stem, what tissue forms the hypodermis?',
        options: ['Sclerenchyma', 'Collenchyma', 'Cork', 'Phloem'],
        answer: 1,
        explanation: 'Collenchyma hypodermis provides flexible mechanical support.'
      },
      {
        q: '[SAMPLE] Endarch xylem means protoxylem faces:',
        options: ['Toward the epidermis', 'Toward the center (pith)', 'Sideways', 'Outside the stem'],
        answer: 1,
        explanation: 'Stem xylem is endarch with smaller protoxylem vessels near the pith.'
      },
      {
        q: '[SAMPLE] Which specimen is classic for T.S. of a dicot stem?',
        options: ['Maize (Zea mays)', 'Sunflower (Helianthus)', 'Rice', 'Bamboo'],
        answer: 1,
        explanation: 'Helianthus stem cleanly demonstrates ringed open vascular bundles.'
      }
    ]
  },

  'exp-01-trig-graphs': {
    bossName: 'SINUSOID BOSS',
    questions: [
      {
        q: '[SAMPLE] What is the period of y = sin(x)?',
        options: ['pi/2', 'pi', '2*pi', '4*pi'],
        answer: 2,
        explanation: 'sin(x + 2*pi) = sin(x), so its fundamental period is 2*pi.'
      },
      {
        q: '[SAMPLE] What is the period of y = cos(2x)?',
        options: ['pi/2', 'pi', '2*pi', '4*pi'],
        answer: 1,
        explanation: 'Period of cos(kx) is 2*pi / |k| = 2*pi / 2 = pi.'
      },
      {
        q: '[SAMPLE] What is the range of y = sin(x)?',
        options: ['[0, 1]', '[-1, 1]', '(-inf, +inf)', '[0, 2*pi]'],
        answer: 1,
        explanation: 'Sine values oscillate smoothly between -1 and +1.'
      },
      {
        q: '[SAMPLE] At x = pi/2, what is the value of cos(2x)?',
        options: ['1', '0', '-1', '0.5'],
        answer: 2,
        explanation: 'cos(2 * pi/2) = cos(pi) = -1.'
      },
      {
        q: '[SAMPLE] How many full cycles does cos(2x) complete in [0, 2*pi]?',
        options: ['1', '2', '3', '4'],
        answer: 1,
        explanation: 'With period pi, it completes two full cycles over 2*pi.'
      }
    ]
  },

  'exp-01-conics': {
    bossName: 'ELLIPSE EMPEROR',
    questions: [
      {
        q: '[SAMPLE] For x^2/a^2 + y^2/b^2 = 1 (a > b), what is the eccentricity range?',
        options: ['e = 0', '0 < e < 1', 'e = 1', 'e > 1'],
        answer: 1,
        explanation: 'An ellipse always has eccentricity strictly between 0 and 1.'
      },
      {
        q: '[SAMPLE] For x^2/25 + y^2/16 = 1, what is the length of the major axis?',
        options: ['5', '8', '10', '16'],
        answer: 2,
        explanation: 'a = 5, so major axis length = 2a = 10.'
      },
      {
        q: '[SAMPLE] What are the foci coordinates for x^2/25 + y^2/16 = 1?',
        options: ['(+-3, 0)', '(+-4, 0)', '(+-5, 0)', '(0, +-3)'],
        answer: 0,
        explanation: 'c = sqrt(25 - 16) = 3, and since a > b, foci lie on the x-axis at (+-3, 0).'
      },
      {
        q: '[SAMPLE] Formula for the length of latus rectum when a > b is:',
        options: ['2a^2 / b', '2b^2 / a', 'a^2 / b', '2ab'],
        answer: 1,
        explanation: 'Latus rectum length = 2b^2 / a.'
      },
      {
        q: '[SAMPLE] If a = b in the ellipse equation, the curve becomes a:',
        options: ['Parabola', 'Hyperbola', 'Circle', 'Straight line'],
        answer: 2,
        explanation: 'When a = b, x^2 + y^2 = a^2 is a circle (e = 0).'
      }
    ]
  },

  'exp-01-html-table': {
    bossName: 'TAG TYRANT',
    questions: [
      {
        q: '[SAMPLE] Which HTML tag defines a table row?',
        options: ['<td>', '<tr>', '<th>', '<table>'],
        answer: 1,
        explanation: '<tr> stands for Table Row, holding <th> or <td> cells.'
      },
      {
        q: '[SAMPLE] Which attribute inside <a> specifies the destination URL?',
        options: ['src', 'href', 'link', 'target'],
        answer: 1,
        explanation: 'href (hypertext reference) sets the link destination.'
      },
      {
        q: '[SAMPLE] Which tag makes header cells bold and centered by default?',
        options: ['<td>', '<th>', '<caption>', '<thead>'],
        answer: 1,
        explanation: '<th> marks a table header cell.'
      },
      {
        q: '[SAMPLE] Which attribute merges two horizontal columns in an HTML table?',
        options: ['rowspan', 'colspan', 'merge', 'width'],
        answer: 1,
        explanation: 'colspan="2" spans a cell across two columns.'
      },
      {
        q: '[SAMPLE] What declaration must appear first in an HTML5 document?',
        options: ['<html>', '<!DOCTYPE html>', '<head>', '<meta>'],
        answer: 1,
        explanation: '<!DOCTYPE html> tells browsers to render in standards-compliant HTML5 mode.'
      }
    ]
  },

  'exp-02-c-factorial': {
    bossName: 'SEGFAULT SERPENT',
    questions: [
      {
        q: '[SAMPLE] Which header file is required for printf() and scanf() in C?',
        options: ['<math.h>', '<stdio.h>', '<string.h>', '<stdlib.h>'],
        answer: 1,
        explanation: '<stdio.h> provides standard input/output functions.'
      },
      {
        q: '[SAMPLE] What is the value of 0! (zero factorial)?',
        options: ['0', '1', '-1', 'Undefined'],
        answer: 1,
        explanation: 'By mathematical definition, 0! = 1.'
      },
      {
        q: '[SAMPLE] Why should fact be initialized to 1 instead of 0?',
        options: ['Faster CPU', 'Multiplying by 0 always gives 0', 'Compiler requirement', 'Saves memory'],
        answer: 1,
        explanation: '1 is the multiplicative identity; initializing to 0 zeroes the product.'
      },
      {
        q: '[SAMPLE] Which format specifier prints an unsigned long long integer in C?',
        options: ['%d', '%f', '%llu', '%c'],
        answer: 2,
        explanation: '%llu formats unsigned long long values, useful for larger factorials.'
      },
      {
        q: '[SAMPLE] What is 5! (factorial of 5)?',
        options: ['25', '60', '120', '720'],
        answer: 2,
        explanation: '5 * 4 * 3 * 2 * 1 = 120.'
      }
    ]
  }
};
