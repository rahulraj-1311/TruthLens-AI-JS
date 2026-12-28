# Reading the TruthLens model evaluation

The Model Insights page reads aggregate evaluation results from `GET /api/model` and service availability from `GET /api/health`. Refreshing this page does not train a model or run an evaluation.

## Dataset provenance

The project identifies the training data as the ISOT Fake and Real News Dataset. The supplied artifact reports “User-supplied Fake/True dataset”. That field identifies the import format. It cannot independently establish the origin or version of the files. If replacing the dataset in a future release, review the project dataset label as well as the API metadata.

The trainer combines the optional title with the text for paired CSV files. It maps Fake.csv to misleading and True.csv to reliable. The dataset total shown in the interface is the sum of the reported training and test counts after cleaning. The metadata does not include the number of rejected rows.

## From raw rows to features

[The importer](../ml-model/train.js) reads a required text column and optional title in each paired CSV. The training input joins title and body. At inference, the separately entered report title and URL are excluded from the feature vector.

1. Collapse whitespace, trim and truncate to 15,000 characters. Skip examples under 30 characters. Keep a single row per lowercased normalized text and exclude keys that carry conflicting labels.
2. Shuffle within each class with a deterministic generator seeded at 42. Hold out 25% of each group, rounded to whole examples. The 39,099 cleaned examples comprise 17,904 misleading and 21,195 reliable articles. The split contains 29,324 training and 9,775 test articles.
3. Lowercase and tokenize with `/[a-z0-9]+/g`. Count individual tokens and adjacent pairs. For non-demo training, keep terms seen in at least two training documents, ranked by document frequency with an English lexical tie-break. The approved vocabulary contains 25,000 features.
4. Compute the following weights using natural logarithms. Here `N` counts training documents, `df` counts training documents containing the term and `count` is its frequency in the input. Discard unknown terms, store only nonzero coordinates and divide by the L2 norm. An empty vector stays zero.

```text
tf     = 1 + ln(count)
idf    = 1 + ln((N + 1) / (df + 1))
weight = tf × idf
```

**Logistic Regression** uses class-balanced cross-entropy with an L2 penalty on the weights. The artifact records 50 full-batch gradient updates, learning rate 1.8 and L2 coefficient 0.0005. For a normalized vector `x`, the reliable score is `sigmoid(bias + weights · x)` and the misleading score is its complement.

**Multinomial Naive Bayes** accumulates normalized TF-IDF weights by class and adds smoothing of 0.4 per feature. It combines the empirical class log priors with feature log weights. The evaluation compares the two log scores. The artifact retains the comparison metrics, while only Logistic Regression parameters are stored for inference.

## Recorded holdout results

| Model | Accuracy | Macro precision | Macro recall | Macro F1 |
| --- | ---: | ---: | ---: | ---: |
| Logistic Regression | 95.09% | 95.14% | 94.97% | 95.05% |
| Multinomial Naive Bayes | 95.96% | 95.97% | 95.89% | 95.93% |

| Model | Actual class | Predicted misleading | Predicted reliable |
| --- | --- | ---: | ---: |
| Logistic Regression | Misleading | 4,189 | 287 |
| Logistic Regression | Reliable | 193 | 5,106 |
| Multinomial Naive Bayes | Misleading | 4,257 | 219 |
| Multinomial Naive Bayes | Reliable | 176 | 5,123 |

Each matrix totals 9,775. For example, Logistic Regression correctly assigned 4,189 + 5,106 = 9,295 held-out labels. Divide by 9,775 for 95.09% accuracy. Naive Bayes scored higher on this split. The implementation explicitly selects Logistic Regression for live use. The comparison alone does not justify switching models.

## Evaluation and live classification

In `ml-model/classifier.js`, the label order is misleading (0), reliable (1). The evaluator stores counts in `matrix[actual][predicted]`. The upper-right cell counts misleading articles predicted reliable. The lower-left cell counts reliable articles predicted misleading. The evaluator applies a binary cutoff of 0.5. Precision, recall and F1 are separate arithmetic means of the corresponding per-class scores.

Both algorithms use the same stratified random holdout. The vectorizer learns its vocabulary and inverse document frequencies from training articles alone. Similar sources, dates and events can still occur on both sides of this split. Performance on a later time period or unfamiliar publisher may differ. The comparison does not select the production classifier. The current prediction path uses the stored Logistic Regression coefficients.

### Reading confidence and coverage

Coverage is the fraction of alphabetic token occurrences that match unigram entries in the fitted vocabulary. Repeated words count repeatedly. Numeric and mixed alphanumeric tokens can contribute to TF-IDF but are excluded from the coverage denominator. With no alphabetic tokens, coverage is zero.

Confidence is the larger of the two class scores. It has no demonstrated calibration as a probability of factual correctness. **Uncertain** is an abstention rule on top of the two-class predictor. The stored matrices do not measure the live abstention rate, accuracy among accepted cases or accuracy on unseen publishers. A stronger evaluation would freeze the current rules, hold out later dates or entire sources and report both the fraction accepted and errors among those cases.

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

## Reproduction boundaries

Use `node scripts/verify-model.js` to check the release artifact and compare its aggregate metrics with [the public API](https://truthlens-ai-js.vercel.app/api/model). No retraining or access to individual articles is needed for that check.

To study training separately, use an isolated disposable checkout with authorized `Fake.csv` and `True.csv` files in `ml-model/data/isot/`. Each needs a `text` column. The importer accepts up to 200 MiB per file and 60,000 rows combined. After installing dependencies, `npm run train -- --dataset-dir ml-model/data/isot` overwrites the artifact in that checkout. Omitting the dataset arguments trains a synthetic demo. Never use these commands as part of the release build. Reproducing the exact evaluation requires the original files and ordering.
