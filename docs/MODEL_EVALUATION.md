# Reading the TruthLens model evaluation

The Model Insights page reads aggregate evaluation results from `GET /api/model` and service availability from `GET /api/health`. Refreshing this page does not train a model or run an evaluation.

## Dataset provenance

The project identifies the training data as the ISOT Fake and Real News Dataset. The supplied artifact reports “User-supplied Fake/True dataset”. That field identifies the import format. It cannot independently establish the origin or version of the files. If replacing the dataset in a future release, review the project dataset label as well as the API metadata.

The trainer combines the optional title with the text for paired CSV files. It maps Fake.csv to misleading and True.csv to reliable. The dataset total shown in the interface is the sum of the reported training and test counts after cleaning. The metadata does not include the number of rejected rows.

## Evaluation and live classification

In `ml-model/classifier.js`, the label order is misleading (0), reliable (1). The evaluator stores counts in `matrix[actual][predicted]`. The upper-right cell counts misleading articles predicted reliable. The lower-left cell counts reliable articles predicted misleading. The evaluator applies a binary cutoff of 0.5. Precision, recall and F1 are separate arithmetic means of the corresponding per-class scores.

Both algorithms use the same stratified random holdout. The vectorizer learns its vocabulary and inverse document frequencies from training articles alone. Similar sources, dates and events can still occur on both sides of this split. Performance on a later time period or unfamiliar publisher may differ. The comparison does not select the production classifier. The current prediction path uses the stored Logistic Regression coefficients.

## Phase 5 browser verification

The following observations came from the three existing workspace samples against the local server and the supplied model. Each displayed label, confidence and reason matched its own `POST /api/analyze` response. These are application checks, not an additional test set or accuracy estimate.

| Existing sample | API label | Confidence | Vocabulary coverage | Triggered rules |
| --- | --- | ---: | ---: | --- |
| Community update | Uncertain | 53.7% | 100% | Low confidence |
| Viral message | Uncertain | 52.4% | 100% | Low confidence |
| Short claim | Uncertain | 51% | 100% | Short input and low confidence |

The live predictor returns Uncertain when any one of the following conditions holds.

- Fewer than eight alphabetic tokens remain.
- Fewer than 35% of the alphabetic tokens occur in the fitted vocabulary.
- The higher of the two class scores is below 70%.

The checks precede rounding for display. Complete vocabulary coverage can coincide with low confidence. Knowing each word does not imply that the weighted text strongly favors either class. A strong class score also cannot establish a claim’s truth. Review independent reporting and primary sources.

No held-out labels were read for these checks. The model artifact had the same SHA-256 before and after validation.

## Phase 8 integration verification

The [Phase 8 investigation](PHASE_8.md#8c--prediction-investigation) compared 15 inputs with the approved predictor at `1461198`, the current predictor, the local API, the analyzer and saved reports. All 15 matched. The 12 earlier examples averaged 53.4% confidence. Across the full group, leading scores ranged from 51.0% to 59.9%. All triggered the live low-confidence rule. Short claim also triggered the length rule, and the constructed vocabulary check triggered the coverage rule. No integration discrepancy was found in this sample.

The three built-in walkthrough examples agreed with their corresponding analysis results without saving reports. A separate browser fixture exercised mixed categories and the three result colors. It was excluded from the model checks. The trained artifact, evaluation metrics and live decision rules remain unchanged.
